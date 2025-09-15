import { Router, Request, Response } from "express";
import { InfluxDBService } from "../database/influxdb";
import { validateTimeRangeQuery, validateWritePoint } from "../middleware/validation";
import { asyncHandler, createResponse, APIError } from "../middleware/errorHandler";
import { ApiResponse, ValidatedTimeRangeRequest, ValidatedWriteRequest } from "../types/types";
import logger from "../utils/logger";

const router = Router();
const db = new InfluxDBService();

/*
GET /data - query data within a time range
query parameters:
-strat: Start time iso format or relative like -1h
-stop: end time optional, default to now
-measurement: measurement name required
-field: field name optiona;, get all field if not specified
-tag: JSON string of tag filters, optional
 */

// example GET/api/data?start=-1h&measurement=temperature&field=value&tags={"location":"office"}

// the request contains these parameters in it Request<Params(route parameters :id), ResBody(response body type), ReqBody(request body type for post/put), ReqQuery(query parameter type)>
router.get('/data', validateTimeRangeQuery, asyncHandler(async (req: Request<{}, {}, {}, ValidatedTimeRangeRequest>, res: Response) =>{ // including ValidatedTimeRangeRequest in the request format
    const query = req.query;

    try{
        const timeRangeQuery = {
            start: query.start,
            stop: query.stop || 'now()',
            measurement: query.measurement,
            field: query.field ? query.field.toString() : "AverageVolt" ,
            tag: query.tags ? JSON.parse(query.tags) : undefined
        };
        

        const data = await db.getDataTimeRange(timeRangeQuery);

        logger.info("the data after sending the query to db and recieving the response is",{
            logMetaData: {
                "data_lenght": data.length,
                "data": data
            }
        })

        const response: ApiResponse = createResponse(
            true,
            `Found ${data.length} data points`,
            {
                points: data,
                query: timeRangeQuery,
                count: data.length
            }
        );
        logger.info("the respnse to be shown is",{
            metadata: {
                "response": response
            }
        })
        res.json(response);
    }
    catch(error : any){
        logger.error("Error during getting response from db is",{
            metadata: {
                "Error": error,
            },
            stack: (error as Error).stack
        })
        throw new APIError(`Failed to query data: ${error.message}`, 500);
    }
}));

// get/measurements - get list of availabel measurements
router.get('/measurements', asyncHandler(async (req: Request, res: Response) =>{
    try{
        const measurement = await db.getMeasurements();

        const response: ApiResponse = createResponse(
            true,
            `Found ${measurement.length} measurements`,
            {
                measurement,
                count: measurement.length
            }
        );

        res.json(response);
    }
    catch(error : any){
        throw new APIError(`Failed to get measurements: ${error.message}`, 500);
    }
}));

export default router;