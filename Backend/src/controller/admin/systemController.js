import { exec } from 'child_process';
import Joi from 'joi';
import { handleSuccess, handleError, joiErrorHandle } from '../../utils/responseHandler.js';

/**
 * Fetch PM2 logs for the application.
 * Returns output of "pm2 logs --lines <n> --nostream"
 */
export const getPm2Logs = async (req, res) => {
  try {
    const schema = Joi.object({
      lines: Joi.number().integer().min(1).max(1000).default(100)
    });

    const { error, value } = schema.validate(req.query);
    if (error) return joiErrorHandle(res, error);

    const { lines } = value;
    
    // Command to execute
    const command = `pm2 logs --lines ${lines} --nostream`;

    exec(command, (execError, stdout, stderr) => {
      if (execError) {
        return handleSuccess(res, 200, "PM2 not found or command failed locally.", { 
          output: stderr || stdout || execError.message,
          tip: "This endpoint is designed to run on a production server with PM2 installed."
        });
      }

      return handleSuccess(res, 200, "Logs fetched successfully", {
        logs: stdout,
        errorLogs: stderr
      });
    });
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};

/**
 * Basic health check for the system
 */
export const getSystemStatus = async (req, res) => {
  try {
    const uptime = process.uptime();
    const memoryUsage = process.memoryUsage();
    
    return handleSuccess(res, 200, "System status fetched", {
      uptime: `${Math.floor(uptime / 60)} minutes`,
      memory: {
        rss: `${Math.round(memoryUsage.rss / 1024 / 1024)} MB`,
        heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)} MB`
      },
      nodeVersion: process.version,
      platform: process.platform
    });
  } catch (err) {
    return handleError(res, 500, err.message);
  }
};
