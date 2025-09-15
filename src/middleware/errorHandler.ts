import { Request, Response, NextFunction} from "express";
import { ErrorResponse } from "../types/types";

// custom error class fro API errors
export class APIError extends Error{
    public statuscode: number;
    public isOperational: boolean;

    constructor(message:string, statuscode: number = 500){
        super(message);
        this.name = 'APIError';
        this.statuscode = statuscode;
        this.isOperational = true; // distuinguishes operational error from programming error

        Error.captureStackTrace(this, this.constructor);
    }
}

// global error handling middleware
// this catches all errors thrown in the application and formats them consistantely

export const errorHandler =(
    error : Error | APIError,
    req: Request,
    res: Response,
    next: NextFunction
) : void =>{
    console.error('Error occurred:', {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  });

  let statusCode = 500;
  let message= "Internal Server error";

  // handle diffrent types of error
  if(error instanceof APIError){
    statusCode = error.statuscode;
    message= error.message;
  }
  else if(error.name == 'ValidationError'){
    statusCode = 400;
    message = 'Validation error' + error.message;
  }
  else if(error.name == 'CastError'){
    statusCode = 400;
    message = 'Invalid data format';
  }
  else if(error.message.includes('InfluxDB')){
    statusCode = 503;
    message= 'DataBase service unavailable';
  }
  else if(error.message.includes('ECONNREFUSED')){
    statusCode = 503;
    message= 'Unable to connect to database';
  }

  const errorResponse: ErrorResponse = {
    success: false,
    error: error.name || "Error",
    message,
    timestamp: new Date().toISOString(),
    statusCode
  };

  // in development include statcktree
  if (process.env.NODE_ENV === 'development') {
    (errorResponse as any).stack = error.stack;
  }

  res.status(statusCode).json(errorResponse);
};

/**
 * 404 Not Found handler
 */
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  const error = new APIError(`Route ${req.originalUrl} not found`, 404);
  next(error);
};

/**
 * Async error wrapper utility
 * Wraps async route handlers to automatically catch and forward errors
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Creates standardized API responses
 */
export const createResponse = <T>(
  success: boolean,
  message: string,
  data?: T,
  error?: string
) => {
  return {
    success,
    message,
    data,
    error,
    timestamp: new Date().toISOString()
  };
};