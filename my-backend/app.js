const express = require('express');
const cors = require('cors');
const { port } = require('./src/config/env');
const apiRoutes = require('./src/routes');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'PortaPic API' });
});

app.use('/api', apiRoutes);

if (require.main === module) {
  app.listen(port, () => {
    console.log(`PortaPic API listening on port ${port}`);
  });
}

module.exports = app;
