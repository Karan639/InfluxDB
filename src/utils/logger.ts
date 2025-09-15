import winston from "winston";
import path from "path";

const LogLevels = {
  error: 0,
  warning: 1,
  info: 2,
  debug: 3,
};

const addCallerInfo = winston.format((info) => {
  const obj: { stack?: string } = {};
  Error.captureStackTrace(obj);

  if (obj.stack) {
    // Split stack trace into lines
    const stackLines = obj.stack.split("\n");
    // Find the first call site that is not winston internals
    const callerLine = stackLines.find(
      (line) =>
        !line.includes("node_modules/winston") &&
        !line.includes("internal/") &&
        !line.includes("logger.ts")
    );

    if (callerLine) {
      const match = callerLine.match(/\((.*):(\d+):(\d+)\)/);
      if (match && match[1]) {
        info.file = path.relative(process.cwd(), match[1]);
        info.line = match[2];
        info.col = match[3];
      }
    }
  }
  return info;
});

const logger = winston.createLogger({
  levels: LogLevels,
  format: winston.format.combine(
    winston.format.errors({ stack: true }),
    winston.format.timestamp({ format: "YYYY-MM-DD hh:mm:ss.SSS A" }),
    addCallerInfo(), // attach file/line
    winston.format.printf(({ timestamp, level, message, file, line, col, ...meta }) => {
      return `${timestamp} [${level}] (${file || "unknown"}:${line || ""}) ${message} ${
        Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ""
      }`;
    })
  ),
  transports: [new winston.transports.Console()],
});

export default logger;
