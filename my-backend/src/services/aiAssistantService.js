const { GoogleGenAI, Type } = require('@google/genai');
const calendarService = require('./calendarService');
const adminBookingService = require('./adminBookingService');
const reportService = require('./reportService');
const { HttpError, badRequest, serviceUnavailable } = require('../utils/httpError');
const { parseYearMonth } = require('../utils/validators');
const { todayInBusinessTz } = require('../utils/dates');
const { EVENT_STATUSES, BUSINESS_MODELS, MAX_SLOTS_PER_DAY } = require('../config/constants');

const MODEL = 'gemini-2.5-flash';
const MAX_TOOL_ROUNDS = 5;
const MAX_QUESTION_LENGTH = 2000;

let aiClient = null;
function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw serviceUnavailable('AI assistant is not configured (GEMINI_API_KEY missing)');
  }
  if (!aiClient) aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return aiClient;
}

// ---- Strictly read-only tools ----
const functionDeclarations = [
  {
    name: 'get_calendar_availability',
    description: `Get photobooth slot availability for a month. Max ${MAX_SLOTS_PER_DAY} slots/day. Only occupied dates are returned; unlisted dates are fully available.`,
    parameters: {
      type: Type.OBJECT,
      properties: {
        year: { type: Type.INTEGER, description: 'Four-digit year, e.g. 2026' },
        month: { type: Type.INTEGER, description: 'Month number 1-12' },
      },
      required: ['year', 'month'],
    },
  },
  {
    name: 'get_bookings_summary',
    description: 'Get booking counts per status and a list of the most recent bookings (newest event date first), optionally filtered.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: { type: Type.STRING, enum: EVENT_STATUSES, description: 'Filter by event status' },
        business_model: { type: Type.STRING, enum: BUSINESS_MODELS, description: 'Filter by business model' },
        limit: { type: Type.INTEGER, description: 'Max bookings to return (1-50, default 10)' },
      },
    },
  },
  {
    name: 'get_financial_summary',
    description: 'Get monthly financial KPIs: bookings, rental revenue, profit-sharing gross sales and organizer payout, expenses, net revenue (IDR).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        year: { type: Type.INTEGER, description: 'Four-digit year, e.g. 2026' },
        month: { type: Type.INTEGER, description: 'Month number 1-12' },
      },
      required: ['year', 'month'],
    },
  },
  {
    name: 'get_unpaid_rental_bookings',
    description: 'List active rental bookings that are unpaid or only deposit-paid, with outstanding amounts and balance due dates.',
  },
  {
    name: 'get_custom_frame_queue',
    description: 'List custom frame design requests that are not yet approved for active bookings, ordered by event date.',
  },
];

const toolHandlers = {
  get_calendar_availability: (args) => calendarService.getMonthAvailability(parseYearMonth(args)),
  get_bookings_summary: (args) => adminBookingService.getBookingsSummary(args),
  get_financial_summary: (args) => reportService.getMonthlySummary(parseYearMonth(args)),
  get_unpaid_rental_bookings: () => adminBookingService.getUnpaidRentalBookings(),
  get_custom_frame_queue: () => adminBookingService.getCustomFrameQueue(),
};

async function executeTool(name, args) {
  const handler = toolHandlers[name];
  if (!handler) return { error: `Unknown tool: ${name}` };
  try {
    return { result: await handler(args || {}) };
  } catch (err) {
    if (!(err instanceof HttpError)) console.error(`[ai] tool ${name} failed:`, err);
    return { error: err instanceof HttpError ? err.message : 'Tool execution failed' };
  }
}

function buildSystemInstruction() {
  return [
    'Kamu adalah asisten data internal untuk admin PortaPic Photobooth.',
    `Tanggal hari ini: ${todayInBusinessTz()} (zona waktu Asia/Jakarta).`,
    `Konteks bisnis: PortaPic memiliki ${MAX_SLOTS_PER_DAY} set photobooth (maksimal ${MAX_SLOTS_PER_DAY} slot per hari). Model bisnis: "rental" (sewa paket) dan "profit_sharing" (bagi hasil dengan penyelenggara).`,
    'Aturan:',
    '- Jawab secara ringkas dan jelas dalam Bahasa Indonesia. Jika admin bertanya dalam bahasa lain, jawab dalam bahasa yang sama.',
    '- Selalu gunakan tools yang tersedia untuk mengambil data. Jangan mengarang angka, nama, atau tanggal. Jika data tidak tersedia, katakan dengan jujur.',
    '- Format mata uang Rupiah dengan rapi, contoh: Rp 1.500.000 (titik sebagai pemisah ribuan, tanpa desimal).',
    '- Format tanggal agar mudah dibaca, contoh: 27 Nov 2026.',
    '- Akses kamu HANYA BACA (read-only). Jangan pernah mengklaim bisa atau sudah membuat, mengubah, membatalkan, atau menghapus data apa pun. Jika diminta melakukan perubahan, jelaskan bahwa admin harus melakukannya melalui dashboard.',
    '- Gunakan daftar atau poin singkat bila menampilkan beberapa item.',
  ].join('\n');
}

async function answerQuestion(question) {
  if (typeof question !== 'string' || !question.trim()) {
    throw badRequest('question is required');
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    throw badRequest(`question must be at most ${MAX_QUESTION_LENGTH} characters`);
  }

  const ai = getClient();
  const contents = [{ role: 'user', parts: [{ text: question.trim() }] }];
  const toolsUsed = [];
  const systemInstruction = buildSystemInstruction();

  try {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
      const forceAnswer = round === MAX_TOOL_ROUNDS;
      const response = await ai.models.generateContent({
        model: MODEL,
        contents,
        config: {
          systemInstruction,
          temperature: 0.2,
          tools: [{ functionDeclarations }],
          ...(forceAnswer ? { toolConfig: { functionCallingConfig: { mode: 'NONE' } } } : {}),
        },
      });

      const calls = response.functionCalls || [];
      if (!calls.length || forceAnswer) {
        const answer = (response.text || '').trim();
        return {
          answer: answer || 'Maaf, saya tidak dapat menyusun jawaban saat ini. Silakan coba pertanyaan lain.',
          toolsUsed,
        };
      }

      // Keep the model turn as-is (includes thought signatures required for multi-turn tool use)
      contents.push(response.candidates[0].content);

      const responseParts = [];
      for (const call of calls) {
        const args = call.args || {};
        toolsUsed.push({ name: call.name, args });
        const output = await executeTool(call.name, args);
        responseParts.push({
          functionResponse: {
            ...(call.id ? { id: call.id } : {}),
            name: call.name,
            response: output,
          },
        });
      }
      contents.push({ role: 'user', parts: responseParts });
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error('[ai] Gemini request failed:', err);
    throw new HttpError(502, 'AI assistant request failed. Please try again later.');
  }

  return { answer: 'Maaf, saya tidak dapat menyusun jawaban saat ini.', toolsUsed };
}

module.exports = { answerQuestion, functionDeclarations };
