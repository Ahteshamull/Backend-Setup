import express from "express";
import {
  checkAuth,
  forgotPassword,
  login,
  logout,
  OtpVerify,
  ResendOtp,
  resetPassword,
  signup,
} from "../../controllers/auth/auth.js";

const router = express.Router();
//localhost:3000/api/v1/auth/registration
router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", logout);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/check-auth", checkAuth);
router.post("/otp-verify", OtpVerify);
router.post("/resend-otp", ResendOtp);

export default router;
