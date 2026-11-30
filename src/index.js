import dotenv from 'dotenv';
import connectDb from './db/server.js';
import { app } from './app.js';

dotenv.config();

connectDb()
.then(
    app.listen(process.env.PORT || 5000 ,()=>{
        console.log(`Server running listin on port: ${process.env.PORT  }`)
    })
)
.catch((err)=>{
    console.log("Database Connection Error!" , err)
})