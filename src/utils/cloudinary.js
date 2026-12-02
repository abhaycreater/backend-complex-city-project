
import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});
console.log("Cloudinary configuration:", {
    cloudName: !!process.env.CLOUDINARY_NAME,
    apiKey: !!process.env.CLOUDINARY_API_KEY,
    apiSecret: !!process.env.CLOUDINARY_API_SECRET
});

// Upload file to Cloudinary
const uploadOnCloudinary = async (localFilePath) => {

    if (!localFilePath) return null;

    try {

        // Upload local file to Cloudinary
        const response = await cloudinary.uploader.upload(
            localFilePath,
            {
                resource_type: "auto"
            }
        );

        console.log("File uploaded successfully:", response.secure_url);

        return response;

    } catch (error) {

        // Print actual Cloudinary error
        console.error("CLOUDINARY ERROR:", error);

        return null;

    } finally {

        // Delete temporary local file
        try {
            await fs.promises.unlink(localFilePath);
        } catch (error) {

            if (error.code !== "ENOENT") {
                console.error("File deletion error:", error);
            }

        }
    }
};

export { uploadOnCloudinary };
