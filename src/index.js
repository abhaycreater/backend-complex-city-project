
import dotenv from "dotenv";

// STEP 1: Load environment variables first
dotenv.config({
    path: "./.env"
});

// STEP 2: Import application modules only after dotenv loads
const { default: connectDb } = await import("./db/server.js");
const { app } = await import("./app.js");

// STEP 3: Define server port
const PORT = process.env.PORT || 5000;

// STEP 4: Connect database
connectDb()
.then(() => {

    // STEP 5: Start server after database connection
    app.listen(PORT, () => {
        console.log(`Server running on port: ${PORT}`);
    });

})
.catch((err) => {
    console.log("Database Connection Error!", err);
});
