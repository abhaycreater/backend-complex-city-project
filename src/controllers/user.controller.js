
import { apiError } from "../utils/apiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { User } from "../models/user.models.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { apiResponse } from "../utils/apiResponse.js";

// Register User Controller
const registerUser = asyncHandler(async (req, res) => {

    // STEP 1: Get user details from request body
    const { userName, email, fullName, password } = req.body;

    // STEP 2: Check whether all required fields are provided
    if ([userName, email, fullName, password].some(
        (field) => !field || field.trim() === ""
    )) {
        throw new apiError(400, "All fields are required.");
    }

    // STEP 3: Check whether user already exists
    const existingUser = await User.findOne({
        $or: [{ userName }, { email }]
    });

    // If user exists, throw an error
    if (existingUser) {
        throw new apiError(
            409,
            "User with this email or username already exists."
        );
    }

    // STEP 4: Get uploaded image paths from Multer
    const avatarLocalPath = req.files?.avatar?.[0]?.path;
    const coverImageLocalPath = req.files?.coverImage?.[0]?.path;

    // STEP 5: Check whether avatar image is uploaded
    if (!avatarLocalPath) {
        throw new apiError(400, "Avatar image is required.");
    }

    // STEP 6: Upload avatar image to Cloudinary
    const avatar = await uploadOnCloudinary(avatarLocalPath);

    // Upload cover image only if provided
    const coverImage = coverImageLocalPath
        ? await uploadOnCloudinary(coverImageLocalPath)
        : null;

    // STEP 7: Check whether avatar upload was successful
    if (!avatar?.url) {
        throw new apiError(400, "Avatar image upload failed.");
    }

    // STEP 8: Create new user in MongoDB
    const createdUser = await User.create({
        userName: userName.toLowerCase(),
        password,
        email,
        fullName,
        avatar: avatar.url,
        coverImage: coverImage?.url || ""
    });

    // STEP 9: Fetch created user without sensitive information
    const user = await User.findById(createdUser._id).select(
        "-password -refreshToken"
    );

    // STEP 10: Check whether user was created successfully
    if (!user) {
        throw new apiError(
            500,
            "Something went wrong while registering the user."
        );
    }

    // STEP 11: Send successful response to client
    return res.status(201).json(
        apiResponse(201, user, "User registered successfully.")
    );
});

export default registerUser;
