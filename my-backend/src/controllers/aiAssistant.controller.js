const aiAssistantService = require('../services/aiAssistantService');

async function query(req, res) {
  const { question } = req.body || {};
  res.json(await aiAssistantService.answerQuestion(question));
}

module.exports = { query };
