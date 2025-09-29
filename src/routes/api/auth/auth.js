// import express from "express";
// import authMiddleware from './../../../middlewares/authmiddleware.js';
// import { allUser, login, OtpVerify, registration, ResendOtp } from "../../../controllers/auth/auth.js";

// const router = express.Router();
// //localhost:3000/api/v1/auth/registration

// router.post("/registration", registration);
// router.post("/login", login);
// router.post("/otp-verify", OtpVerify);
// router.post("/resend-otp", ResendOtp);
// router.get("/all-users", authMiddleware, allUser);
// export default router;
import express from "express";
import { signup } from "../../../controllers/auth/auth.js";

const router = express.Router();

router.post("/signup", signup);

export default router;


