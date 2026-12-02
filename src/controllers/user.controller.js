
import { apiError } from "../utils/apiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { User } from "../models/user.models.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { apiResponse } from "../utils/apiResponse.js";
import jwt from 'jsonwebtoken'

const generateAccessAndRefreshToken = async (userId) => {
    try {
        // Find user from MongoDB
        const user = await User.findById(userId);

        if (!user) {
            throw new apiError(404, "User not found");
        }

        // Generate both tokens
        const accessToken = await user.generateAccessToken();
        const refreshToken = await user.generateRefreshToken();

        // Save refresh token in database
        user.refreshToken = refreshToken;

        await user.save({ validateBeforeSave: false });

        return { accessToken, refreshToken };

    } catch (error) {
        // Show original error in terminal
        console.error("TOKEN GENERATION ERROR:", error);

        throw new apiError(
            500,
            "Internal error while generating access and refresh token"
        );
    }
};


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
        new apiResponse(201, user, "User registered successfully.")
    );
});

const loginUser = asyncHandler(async (req , res)=>{
    const {userName , email , password} = req.body;

    if(!userName && !email){
       throw new apiError(404 , "userName or email is required ") 
    }

    const user = await User.findOne({
        $or:[{userName} , {email}]
    })

    if(!user){
        throw new apiError(404 , "user Not Found")
    }

    const passwordValied = await user.toComparePassword(password);

    if(!passwordValied){
        throw new apiError(401 , "Invalied user credentials")
    }

    const {accessToken , refreshToken} = await generateAccessAndRefreshToken(user._id)

    const logUser = await User.findById(user._id).select("-password -refreshToken") 

    const option = {
        httpOnly: true,
        secure: true
    }

    return res
    .status(200)
    .cookie("accessToken" , accessToken , option)
    .cookie("refreshToken" , refreshToken , option)
    .json(
        new apiResponse(
            200,
            {
                user: logUser , accessToken , refreshToken
            },
            "User Login Successfully"
        )
    )
})

const logoutUser = asyncHandler(async (req, res)=>{
    await User.findByIdAndUpdate(
        req.user._id,{
            $set:{
                refreshToken: undefined
            }
        },
        {
            new: true
        }
    )

    const option = {
        httpOnly: true,
        secure: true
    }
    return res.status(200)
    .clearCookie("accessToken" , option)
    .clearCookie("refreshToken" , option)
    .json(new apiResponse(200 , "user logged Out"))
})

const  accessRefreshToken = asyncHandler(async (req, res)=>{
    const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if(!incomingRefreshToken){
        throw new apiError(401 , "Unauthorized request")
    }

    try {
        const decodeToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )

        if(!decodeToken){
            throw new apiError(401 , "Invalied refresh token")
        }

        const user  = User.findById(decodeToken?._id);

        if(!user){
            throw new apiError(401 , "Invalied refresh token for user")
        }

        if(incomingRefreshToken !== user?.refreshToken){
            throw new apiError(400 , "Refresh token will be expired")
        }

        const option ={
            httpOnly: true,
            secure: true
        };

        const {accessToken , newRefreshToken} = generateAccessAndRefreshToken(user?._id)

        return res.status(200)
        .cookie("accessToken" , accessToken , option)
        .cookie("refreshToken" , newRefreshToken , option)
        .json(
            new apiResponse(
                200,
                {accessToken , refreshToken: newRefreshToken},
                "Access token refreshed"
            )
        )
    } catch (error) {
        if (error instanceof apiError) {
                    throw error;
            }
        
        throw new apiError(401, "Invalid refresh token");
    }
})

export {registerUser, loginUser , logoutUser, accessRefreshToken}
