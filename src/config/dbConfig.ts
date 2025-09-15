import dotenv from "dotenv";

dotenv.config(); // load env varibles 

export const config = {
    //server configurations
    server : {
        port : parseInt(process.env.PORT || '3000', 10),
        nodeEnv : process.env.NODE_ENV || 'development',
    },

    // influxdb configurations
    influxdb : {
        url: process.env.INFLUX_URL || 'http://localhost:8086',
        token: process.env.INFLUXDB_TOKEN || '',
        org : process.env.INFLUX_ORG || '',
        bucket: process.env.INFLUX_BUCKET || ''
    }
};

// below function to validate if all required environment are met
// call this at the start of the application fail fast if config missing

export const validateConfig = () : void=>{
    const requiredVars = [
        'INFLUX_URL',
        'INFLUXDB_TOKEN',
        'INFLUX_ORG',
        'INFLUX_BUCKET'
    ];

    const missingVars = requiredVars.filter( varName => !process.env[varName]);

    if(missingVars.length > 0){
        throw new Error(`Missing required environment varibles: ${missingVars.join(', ')}`, );
    }
};