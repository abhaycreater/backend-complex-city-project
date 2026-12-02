import jwt from "jsonwebtoken";
import { apiError } from "../utils/apiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { User } from "../models/user.models.js";

export const verifyJwt = asyncHandler(async (req, res, next) => {

    try {
        // STEP 1: Get token from cookies or Authorization header
        const token =
            req.cookies?.accessToken ||
            req.header("Authorization")?.replace("Bearer ", "");

        // STEP 2: Check whether token exists
        if (!token) {
            throw new apiError(401, "Unauthorized request");
        }

        // STEP 3: Verify JWT token
        const decodedToken = jwt.verify(
            token,
            process.env.ACCESS_TOKEN_SECRET
        );

        // STEP 4: Find user in database
        const user = await User.findById(decodedToken?._id)
            .select("-password -refreshToken");

        // STEP 5: Check whether user exists
        if (!user) {
            throw new apiError(401, "Invalid access token");
        }

        // STEP 6: Store user information in request
        req.user = user;

        // STEP 7: Move to next middleware/controller
        next();

    } catch (error) {

        if (error instanceof apiError) {
            throw error;
        }

        throw new apiError(401, "Invalid access token");
    }
});
