import {InfluxDB, Point, WriteApi, QueryApi} from '@influxdata/influxdb-client';
import {config} from '../config/dbConfig';
import { DataPoint, WriteDataPoint, TimeRangeQuery } from '../types/types';
import logger from '../utils/logger';

/*
this class handles all interactions with InfluxDB including:
connection management, reading data with time range query, writing daa point
*/

export class InfluxDBService{
    private client: InfluxDB;
    private writeApi: WriteApi;
    private queryApi: QueryApi;

    constructor(){
        // initialise influxdb client with configrations
        this.client = new InfluxDB({
            url: config.influxdb.url,
            token: config.influxdb.token,
        });

        // create API's for writing and quering
        this.writeApi = this.client.getWriteApi(config.influxdb.org, config.influxdb.bucket);
        this.queryApi = this.client.getQueryApi(config.influxdb.org);

        // configure write operation for better performance
        this.writeApi.useDefaultTags({host: 'node-api'});
        logger.debug("InfluxDB client initialised");
    }

    // write single data point to influxdb
    async writePoint(dataPoint: WriteDataPoint): Promise<void>{
        try{
            const point = new Point(dataPoint.measurement);

            // add tag (indexed metadata)
            if(dataPoint.tags){
                Object.entries(dataPoint.tags).forEach(([key, value]) => {
                    point.tag(key, value);
                });
            }

            // add field (actual data point)
            Object.entries(dataPoint.fields).forEach(([key , value]) =>{
                if(typeof value == 'number'){
                    point.floatField(key, value);
                }
                else if(typeof value == 'boolean'){
                    point.booleanField(key, value);
                }
                else{
                    point.stringField(key, value.toString());
                }
            });

            // set timestamp if provided, otherwis use current time
            if(dataPoint.timestamp){
                const timestamp = dataPoint.timestamp instanceof Date ?
                    dataPoint.timestamp : new Date(dataPoint.timestamp);
                point.timestamp(timestamp);
            }

            // write the point
            this.writeApi.writePoint(point);
            console.log(`Data point written to measurement: ${dataPoint.measurement}`);
        }
        catch(error){
            console.log(`Error writing datapoint: `, error);
            throw new Error(`Failed to write data point: ${error}`);
        }
    }

    // query data from influxdb within a time range
    async getDataTimeRange(query : TimeRangeQuery) : Promise<DataPoint[]> {
        try{
    
            let fluxQuery = `from(bucket: "${config.influxdb.bucket}")
                |> range(start: ${query.start} ${query.stop ? `,stop: ${query.stop}` : ""})
                |> filter(fn: (r) => r["_measurement"] == "${query.measurement}")
                |> filter(fn: (r) => r["tenant_id"] == "cust01")
                |> filter(fn: (r) => r["project_id"] == "proj001")
                |> filter(fn: (r) => r["device_id"] == "dev_kc")
                |> filter(fn: (r) => r["message_name"] == "Cell_1_To_4")
                |> filter(fn: (r) => r["_field"] == "Cell_1" or r["_field"] == "Cell_2" or r["_field"] == "Cell_3" or r["_field"] == "Cell_4")`;

            logger.child({
                logMetadata: `fluxquery = ${fluxQuery}`
            }).info("IS the flux query");

            const data: DataPoint[] = [];

            return new Promise((resolve, reject) => {
                this.queryApi.queryRows(fluxQuery, {
                    next(row, tableMeta) {
                        const point = tableMeta.toObject(row) as DataPoint;
                        data.push(point);
                        logger.info("query push to DB from queryAPI.aueryRow",{
                            logMetadata:{
                                row: row,
                                point: point,
                            }
                        })
                    },
                    error(error) {
                        logger.error("Error querying to DB",{
                            logMetaData:{
                                service: "Sending query to DB",
                                error : error
                            },
                            stack: (error as Error).stack
                        })
                        reject(new Error(`Query failed: ${error}`));
                    },
                    complete() {
                        logger.info("Query sent to DB",{
                            logMetaData: data
                        })
                        resolve(data);
                    },
                });
            });

        }
        catch(error){
            logger.error(" Error connecting to DB", {
                logMetadata: {
                service: "InfluxDBService",
                action: "connect",
                host: "localhost",
                port: 8086,
                },
                stack: (error as Error).stack,
            });
            throw new Error(`Failed to query data: ${error}`);
        }
    }

    // get all measurements availabel in a bucket
    async getMeasurements() : Promise<string[]> {
        try{
            const fluxQuery = `import "influxdata/influxdb/schema" schema.measurements(bucket: "${config.influxdb.bucket}");`

            const measurements : string[] = [];
            return new Promise((resolve, rejects) =>{
                this.queryApi.queryRows(fluxQuery, {
                    next(row, tableMeta) {
                        const record = tableMeta.toObject(row);
                        if (record._value) {
                            measurements.push(record._value);
                        }
                    },
                    error(error) {
                        console.error('Error getting measurements: ', error);
                        rejects(new Error(`Failed to get measurement: ${error}`));
                    },
                    complete: function (): void {
                        console.log(`found ${measurements.length} measurement`);
                        resolve(measurements);
                    }
                })
            })
        }
        catch(error){
            console.error('❌ Error getting measurements:', error);
            throw new Error(`Failed to get measurements: ${error}`);
        }
    }

    // close all connections when the applicaion closes
    async close(): Promise<void>{
        try{
            await this.writeApi.close();
            console.log("InfluxDB connection closed");
        }
        catch(error){
            console.error("Error closing influxDB: ", error);
        }
    }
}