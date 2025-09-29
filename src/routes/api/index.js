import express from "express";
import auth from "./auth.js"; 
import user from "./user.js"; 

const router = express.Router();

// localhost:3000/api/v1/auth/
router.use("/auth", auth);

// localhost:3000/api/v1/user/
router.use("/user", user);

export default router;
