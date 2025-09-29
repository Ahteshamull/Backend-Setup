import express from "express";
import {
    allUser,
    login,
 OtpVerify,
 ResendOtp,
 signup } from './../../../controllers/auth/auth.js';


const router = express.Router();
//localhost:3000/api/v1/auth/registration

router.post("/signup", signup);
router.post("/login", login);
router.post("/otp-verify", OtpVerify);
router.post("/resend-otp", ResendOtp);
router.get("/all-users",  allUser);
export default router;



