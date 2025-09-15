import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import routes from './routes/dbroutes'
import { config, validateConfig } from './config/dbConfig';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

/**
 * Main Express Application
 * This sets up the web server with all middleware and routes
 */

// Validate configuration before starting
try {
  validateConfig();
  console.log('Configuration validated successfully');
} catch (error) {
  console.error('Configuration validation failed:', (error as Error).message);
  console.log('Make sure to copy .env.example to .env and fill in the required values');
  process.exit(1);
}

// Create Express application
const app = express();

// Security middleware
app.use(helmet()); // Sets various HTTP headers for security

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['your-frontend-domain.com'] // Replace with your actual frontend domain
    : true, // Allow all origins in development
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Request parsing middleware
app.use(express.json({ limit: '10mb' })); // Parse JSON bodies
app.use(express.urlencoded({ extended: true, limit: '10mb' })); // Parse URL-encoded bodies

// Compression middleware
app.use(compression()); // Compress response bodies

// Logging middleware
const morganFormat = config.server.nodeEnv === 'production' ? 'combined' : 'dev';
app.use(morgan(morganFormat));

// API Routes
app.use('/api', routes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'InfluxDB Time Series API',
    version: '1.0.0',
    description: 'API for reading and writing time series data to InfluxDB',
    endpoints: {
      health: 'GET /api/health',
      queryData: 'GET /api/data?start={time}&stop={time}&measurement={name}',
      writeData: 'POST /api/data',
      writeBatch: 'POST /api/data/batch',
      latestData: 'GET /api/data/latest/{measurement}',
      measurements: 'GET /api/measurements'
    },
    documentation: 'See README.md for detailed API documentation',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
const server = app.listen(config.server.port, () => {
  console.log(`
🚀 Server is running!
📍 Environment: ${config.server.nodeEnv}
🌐 URL: http://localhost:${config.server.port}
📊 InfluxDB: ${config.influxdb.url}
🏢 Organization: ${config.influxdb.org}
🪣 Bucket: ${config.influxdb.bucket}

📖 API Documentation:
   Health Check: GET http://localhost:${config.server.port}/api/health
   Query Data:   GET http://localhost:${config.server.port}/api/data?start=-1h&measurement=temperature
   Write Data:   POST http://localhost:${config.server.port}/api/data
   Write Batch:  POST http://localhost:${config.server.port}/api/data/batch
   Latest Data:  GET http://localhost:${config.server.port}/api/data/latest/temperature
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('✅ Server closed successfully');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received, shutting down gracefully...');
  server.close(() => {
    console.log('✅ Server closed successfully');
    process.exit(0);
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any) => {
  console.error('🚨 Unhandled Promise Rejection:', reason);
  // In production, you might want to shut down the process
  // process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  console.error('🚨 Uncaught Exception:', error);
  process.exit(1);
});

export default app;