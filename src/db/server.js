import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

const connectDb = async ()=>{
    try {
        const connection = await mongoose.connect(`${process.env.MONGOBD_URI}/${DB_NAME}`)
        console.log(`Database Connected Successfully!....  DB HOST: ${connection.connection.host}`)
    } catch (error) {
        console.log("MongoDb Connection Failed: ", error);
        process.exit(1)

    }
}

export default connectDb;