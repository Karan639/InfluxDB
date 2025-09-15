export interface ApiResponse< T = any>{
    success : boolean;
    data?: T;
    error?: string | undefined;
    message? : string;
    timestamp: string;
}

// time series data point structure
export interface DataPoint{
    _time: string;
    _value: number;
    _field: string;
    _measurement: string;
    [key: string]:any; // additional tag
}

// query parameter for time range request
export interface TimeRangeQuery{
    start: string;
    stop: string;
    measurement: string;
    field?: string;
    tags?: Record<string, string>;
}

// data to write to influxdb
export interface WriteDataPoint{
    measurement: string,
    tags?: Record<string, string>;
    fields: Record<string,number> | string | boolean;
    timestamp?: Date | number;
}

// query statistics
export interface QueryStats{
    recordCount: number;
    executionTime: number;
    queryString: string;
}

// Error response structure
export interface ErrorResponse {
  success: false;
  error: string;
  message: string;
  timestamp: string;
  statusCode: number;
}

// Request validation schemas (used with Joi)
export interface ValidatedTimeRangeRequest {
  start: string;
  stop: string;
  measurement: string;
  field?: string;
  tags?: string; // JSON string that will be parsed
}

export interface ValidatedWriteRequest {
  measurement: string;
  tags?: string; // JSON string that will be parsed
  fields: string; // JSON string that will be parsed
  timestamp?: string; // ISO string
}