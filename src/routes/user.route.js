import { Router } from "express";
import {registerUser, loginUser , logoutUser , accessRefreshToken} from "../controllers/user.controller.js";
import { upload } from "../middleware/multer.middleware.js";
import {verifyJwt} from '../middleware/auth.middleware.js'

const router = Router();

router.route('/register').post(upload.fields([
    {name: "avatar", maxCount: 1},
    {name: "coverImage", maxCount: 1},
]),registerUser)

router.route('/login').post(loginUser);

router.route('/logout').post(verifyJwt , logoutUser)

router.route('/refresh-token').post(accessRefreshToken)

export default router