
import { apiError } from "../utils/apiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { User } from "../models/user.models.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { apiResponse } from "../utils/apiResponse.js";
import jwt from 'jsonwebtoken'
import mongoose from "mongoose";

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

        const user  = await  User.findById(decodeToken?._id);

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

const generatenewPassword = asyncHandler(async(req, res)=>{
    const {oldPassword , newPassword} = req.body

    const user = await  User.findById(req.user?._id)

    if(!user){
        throw new apiError(400 , "Invalied User")
    }

    const getCurrentpassword = await user.toComparePassword(oldPassword);

    if(!getCurrentpassword){
        throw new apiError(400 , "Invalied old password ")
    }

    user.password = newPassword;
    await user.save({validateBeforeSave: false})

    return res.status(200)
    .json(new apiResponse(200 , {} , "Password Changed"))
})

const getCurrentUser = asyncHandler(async (req, res)=>{
    return res.status(200)
    .json(new apiResponse(200 , req.user , "User fetched successfully"))
})

const updateAccountDetails = asyncHandler(async (req, res)=>{
    const {fullName , userName , email} = req.body;

    if(!fullName || !email || !userName){
        throw new apiError(400 , "All fileds are required")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                fullName,
                email,
                userName
            }
        },
        {new: true}
    ).select("-password")

    return res.status(200)
    .json(new apiResponse(200 , user , "Account details Updated successfully"))
})

const updateUserAvatar = asyncHandler(async(req, res)=>{
    const avatarLoaclPath = req.file?.path

    if(!avatarLoaclPath){
        throw new apiError(400 , "Avatar file is missing")
    }

    const avatar = await uploadOnCloudinary(avatarLoaclPath)

    if(!avatar.url){
        throw new apiError(400 , "Error while sending the avatar file in cloudinary")
    }

    const avatarUserUrl = await User.findByIdAndUpdate(req.user?._id,
        {
            $set:{
                avatar: avatar.url
            }
        },
        {new:true}
    )

    return res.status(200)
    .json(new apiResponse(200 , avatarUserUrl ,"avatar updated successfully" ))
})

const updateUserCoverImage = asyncHandler(async(req, res)=>{
    const coverImageLoaclPath = req.file?.path

    if(!coverImageLoaclPath){
        throw new apiError(400 , "Cover Image  file is missing")
    }

    const coverImage = await uploadOnCloudinary(coverImageLoaclPath)

    if(!coverImage.url){
        throw new apiError(400 , "Error while sending the coverImage file in cloudinary")
    }

    const coverImageUserUrl = await User.findByIdAndUpdate(req.user?._id,
        {
            $set:{
                coverImage: coverImage.url
            }
        },
        {new:true}
    )

    return res.status(200)
    .json(new apiResponse(200 , coverImageUserUrl ,"Cover Image updated successfully" ))
})

const getuserChannelProfile = asyncHandler(async (req, res)=>{
    const {username} = req.params;

    if(!username?.trim()){
        throw new apiError(400 , "username is missing")
    }

    const channel = await User.aggregate([
        {
            $match: {
                userName : username?.toLowerCase()
            }
        },
        {
            $lookup:{
                from: "subscriptions",
                localField:"_id",
                foreignField:"channel",
                as: "subscribers"
            }
        },
        {
            $lookup:{
                from:"subscriptions",
                localField:"_id",
                foreignField:"subscriber",
                as: "subscribedTo"
            }
        },
        {
            $addFields:{
                subscribedCount :{
                    $size: "$subscribers"
                },

                channelSubscribedToCount:{
                    $size: "$subscribedTo"
                },

                isSubscribed:{
                    $cond:{
                        if:{$in : [req.user?._id , "subscribers.subscriber"]},
                        than: true,
                        else: false 
                    }
                }
            }
        },
        {
            $project:{
                fullName: 1,
                userName: 1,
                subscribedCount: 1,
                channelSubscribedToCount: 1,
                isSubscribed: 1,
                avatar: 1,
                coverImage: 1,
                email: 1
            }
        }
    ])

    if(!channel?.lenght){
        throw new apiError(404 , "channel does not exiest ")
    }

    return res.status(200)
    .json(new apiResponse(200 , channel[0] , "Channel Dtat fetched successfully "))
})

const getUserWatchHistory = asyncHandler(async (req, res)=>{
    const user = await User.aggregate([
        {
            $match:{
                _id: new mongoose.Types.ObjectId(req.user?._id)
            }
        },
        {
            $lookup:{
                from:"videos",
                localField:"watchHistory",
                foreignField:"_id",
                as: "watchHistory",
                pipeline:[
                    {
                        $lookup:{
                            from:"users",
                            localField: "owner",
                            foreignField:"_id",
                            as:"owner",
                            pipeline:[
                                {
                                    $project:{
                                       fullName:1,
                                       username: 1,
                                        avatar:1
                                    }
                                }
                            ]
                        }
                    },
                    {
                        $addFields:{
                            owner: {
                                $first: "$owner"
                            }
                        }
                    }
                ]
            }
        }
    ])

    return res.status(200)
    .json(new apiResponse(200 , user[0].watchHistory , "watch history fetched successfully."))
})

export {
    registerUser, 
    loginUser , 
    logoutUser, 
    accessRefreshToken , 
    generatenewPassword, 
    getCurrentUser, 
    updateAccountDetails , 
    updateUserAvatar,
    updateUserCoverImage,
    getuserChannelProfile ,
    getUserWatchHistory
}
