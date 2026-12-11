const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const fs = require('fs');
const path = require('path');
const config = require('./config/env');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler, requestId } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', config.isProduction ? 1 : false);
app.use(requestId);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      connectSrc: ["'self'", 'https://psgc.gitlab.io'],
    },
  },
}));
app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', apiLimiter, routes);

// In production, Render serves the Vite build from the same Node service as the API.
// Keep the API's JSON 404 behavior, while allowing React Router URLs to load index.html.
const clientDist = path.resolve(__dirname, '../dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
