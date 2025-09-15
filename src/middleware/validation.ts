import Joi from 'joi';
import { Request, Response, NextFunction, json } from 'express';
import { ErrorResponse } from '../types/types';
import logger from '../utils/logger';
import { request } from 'http';

// vlidation middleware using joi
// this ensures all incoming request have correct format and required field

// schema for time range query validation
export const timeRangeQuerySchema = Joi.object({
    start: Joi.string().required().messages({
        'string.empty': 'Start time is required',
        'any.required': 'Start time is required'
    }),
    stop: Joi.string().optional().allow(''),
    measurement: Joi.string().required().min(10).messages({
        'string.empty': 'Measurement name is required',
        'any.required': 'Measurement name is required'
    }),
    field: Joi.string().optional().allow(''),
    tags: Joi.string().optional().allow('').custom((value, helpers) => {
        if(value){
            try{
                const parsed = JSON.parse(value);
                if(typeof parsed != 'object' || parsed == null){
                    return helpers.error('any.invalid');
                }
                return parsed;
            }
            catch(error){
                return helpers.error('any.invalid');
            }
        }
        return value;
    }).messages({
        'any.invalid': 'Tags must be valid json object'
    })
});

export const writePointSchema = Joi.object({
    measurement: Joi.string().required().min(1).messages({
        'string.empty': 'Measurement name is required',
        'any:required': 'Measurement name is required'
    }),
    tags: Joi.string().optional().allow('').custom((value, helper) =>{
        if(value){
            try{
                const parsede = JSON.parse(value);
                if(typeof parsede != 'object' || parsede == null){
                    return helper.error('any.invalid');
                }
                return parsede;
            }
            catch(error){
                return helper.error('any.invalid');
            }
        }
        return {};
    }).messages({
        'any.invalid': 'Tag must be valid JSON object'
    }),
    field: Joi.string().required().custom((value, helper) =>{
        try{
            const parsed = JSON.parse(value);
            if(typeof parsed != 'object' || parsed == null || Object.keys(parsed).length == 0){
                return helper.error('any.invalid');
            }
            return parsed;
        }
        catch(error){
            return helper.error('any.invalid');
        }
    }).messages({
        'any.required': 'Fields are required',
        'any.invalid': 'Fields must be valid JSON onject with atleast one field'
    }),
    timestamp: Joi.string().optional().allow('').isoDate().messages({
        'string.isoDate': 'Timestamp must be a valid ISO 8601 date string'
    })
});

// generic validation middleware factor
// schema = Joi validation schema
// property = request property to vslidate('body', 'query', 'params')

export const validate = (schema: Joi.ObjectSchema, property: 'body'| 'query'| 'params' = 'body') =>{
    return (req: Request, res: Response, next: NextFunction) : void =>{
        const {error, value} = schema.validate(req[property], {
            abortEarly: false, // show all validation errors
            stripUnknown: true, // remove unknown properties
            allowUnknown: false // dont allow unknown properties
        });

        logger.info("request validated from schema",{
        logMetadate: {
            schema: schema.describe(),
            property,
            request : req[property]
            }
        });

        if(error){
            const errorResponse : ErrorResponse = {
                success: false,
                error: 'Validation error',
                message : error.details.map(detail => detail.message).join(', '),
                timestamp: new Date().toISOString(),
                statusCode : 400
            };
            logger.error("Error during schema validation against schema and query",{
                logMetadata:{
                    "error": errorResponse
                },
                stack: (error as Error).stack,
            });
            res.status(400).json(errorResponse);
            return;
        }

        logger.info("The value after validating from schema",{
            logMetaData:{
                "value": value
            }
        });

        // replace the request property with validateed and sanitized data
        (req as any)[property]= value;
        next();
    };
};

// middelware to validate time range queries
export const validateTimeRangeQuery = validate(timeRangeQuerySchema, 'query');

//middleware to validate write point request
export const validateWritePoint = validate(writePointSchema, 'body');

