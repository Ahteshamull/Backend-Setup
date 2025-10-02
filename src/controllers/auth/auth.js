import EmailValidateCheck from "../../helper/emailValidate.js";
import userModel from "../../models/auth/userModal.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import SendOtp from "../../helper/sendOtp.js";
import otp from "otp-generator-simple";
import otpGenerator from "otp-generator-simple";


export const signup = async (req, res) => {
  let { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    return res.status(404).send({ error: true, message: "Field Is Required" });
  }

  if (!EmailValidateCheck(email)) {
    return res.status(404).send({ error: true, message: "Invalid Email" });
  }
  const existingUser = await userModel.findOne({ email });

  if (existingUser) {
    return res
      .status(404)
      .send({ error: true, message: "Email Already In Use" });
  }

  try {
    bcrypt.hash(password, 10, async function (err, hash) {
      const verifyCode = Math.floor(100000 + Math.random() * 900000).toString();
      if (err) {
        console.log(err);
      } else {
        const user = new userModel({
          name,
          email,
          password: hash,
          role,
        });
        await user.save();
        let sendOtp = await userModel.findOneAndUpdate(
          { email },
          { $set: { otp: verifyCode } },
          { new: true }
        );
        setTimeout(async () => {
          let sendOtp = await userModel.findOneAndUpdate(
            { email },
            { $set: { otp: null } },
            { new: true }
          );
        }, 120000);
        SendOtp(email, verifyCode);
        return res
          .status(201)
          .send({ success: true, message: "Signup Successfully", data: user });
      }
    });
  } catch (error) {
    return res.status(404).send({ error });
  }
};



export const login = async (req, res) => {
  let { email, password } = req.body;
  const existingUser = await userModel.findOne({ email });
  if (existingUser) {
    bcrypt.compare(password, existingUser.password, function (err, result) {
      if (result) {
        if (existingUser.role === "user") {
          let loginUserInfo = {
            id: existingUser._id,
            name: existingUser.name,
            email: existingUser.email,
            role: existingUser.role,
          };

          const token = jwt.sign({ loginUserInfo }, process.env.PRV_TOKEN, {
            expiresIn: "24h",
          });
          res.cookie("token", token, {
            // httpOnly: true,
            secure: false,
          });
          return res.status(200).send({
            success: true,
            message: "User Login Successfully",
            data: loginUserInfo,
            token,
          });
        } else if (existingUser.role === "admin") {
          let loginUserInfo = {
            id: existingUser._id,
            name: existingUser.name,
            email: existingUser.email,
            role: existingUser.role,
          };

          const token = jwt.sign({ loginUserInfo }, process.env.PRV_TOKEN, {
            expiresIn: "24h",
          });
          res.cookie("token", token, {
            // httpOnly: true,
            secure: false,
          });
          return res.status(200).send({
            success: "Admin Login Successfully",
            data: loginUserInfo,
            token,
          });
        }
      } else {
        return res
          .status(404)
          .send({ error: true, message: "Invalid Email or Password" });
      }
    });
  } else {
    return res.status(404).send({
      error: true,
      success: false,
      message: "You Have Don't Any Account",
    });
  }
};

export const logout = async (req, res) => {
  res.clearCookie("token");
  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};


// Forgot Password - Send OTP
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new apiError(400, "Email is required");
  }

  // Find user in both collections
  let user = await User.findOne({ email });

  if (!user) {
    user = await Provider.findOne({ email });
  }

  if (!user) {
    throw new apiError(404, "User with this email does not exist");
  }

  await PasswordReset.cleanExpiredOTPs();

  // Check for existing active OTP
  const existingOTP = await PasswordReset.findActiveOTP(email);

  if (existingOTP) {
    const rateLimit = otpService.validateAttemptRate(
      existingOTP.attempts,
      existingOTP.lastAttempt,
      5, // Max 5 attempts
      15 // 15 minutes lockout
    );

    if (!rateLimit.allowed) {
      throw new apiError(429, rateLimit.message);
    }
  }

  // Generate new OTP
  const otpData = otpService.generateOTPData(email);

  // Delete any existing OTP for this email and create new one
  await PasswordReset.deleteMany({ email });

  const passwordReset = new PasswordReset({
    email,
    hashedOTP: otpData.hashedOTP,
    otpCreatedAt: otpData.otpCreatedAt,
    otpExpiresAt: otpData.otpExpiresAt,
    attempts: 0,
    isUsed: false,
  });

  await passwordReset.save();

  // Send OTP email
  try {
    await emailService.sendOTPEmail(email, otpData.otp, user.fullname);

    return res.status(200).json(
      new apiResponse(
        200,
        {
          email: email,
          expiresIn: "10 minutes",
          message: "OTP sent successfully",
        },
        "Password reset OTP sent to your email"
      )
    );
  } catch (error) {
    // Remove OTP data if email sending fails
    await PasswordReset.deleteMany({ email });

    console.error("Failed to send OTP email:", error);

    // For testing purposes, return the OTP in the response when email fails
    // REMOVE THIS IN PRODUCTION!
    if (process.env.NODE_ENV !== "production") {
      return res.status(200).json(
        new apiResponse(
          200,
          {
            email: email,
            expiresIn: "10 minutes",
            message: "Email service failed, but OTP generated for testing",
            testOTP: otpData.otp, // ONLY FOR TESTING!
          },
          "Password reset OTP generated (email service failed)"
        )
      );
    }

    throw new apiError(500, "Failed to send OTP email. Please try again.");
  }
};

// Verify OTP
const verifyResetOTP =  (req, res) => {
  const { otp } = req.body;

  if (!otp) {
    throw new apiError(400, "OTP is required");
  }

  const activeResets = await PasswordReset.find({
    otpExpiresAt: { $gt: new Date() },
    isUsed: false,
  });

  let validReset = null;
  let user = null;

  // Check each active reset to find matching OTP
  for (const reset of activeResets) {
    const isValidOTP = otpService.verifyOTP(otp, reset.email, reset.hashedOTP);
    if (isValidOTP) {
      validReset = reset;
      break;
    }
  }

  if (!validReset) {
    throw new apiError(400, "Invalid or expired OTP");
  }

  // Find user using the email from the valid reset
  user = await User.findOne({ email: validReset.email });
  if (!user) {
    user = await Provider.findOne({ email: validReset.email });
  }

  if (!user) {
    throw new apiError(404, "User not found");
  }

  // Determine user type for token generation
  const userType = user.role === "provider" ? "provider" : "user";

  // Check rate limiting on the found reset record
  const rateLimit = otpService.validateAttemptRate(
    validReset.attempts,
    validReset.lastAttempt,
    5, // Max 5 attempts
    15 // 15 minutes lockout
  );

  if (!rateLimit.allowed) {
    throw new apiError(429, rateLimit.message);
  }

  // Update attempt count
  validReset.attempts += 1;
  validReset.lastAttempt = new Date();

  // Mark OTP as used and save
  validReset.isUsed = true;
  await validReset.save();

  // Generate reset token
  const resetToken = jwt.sign(
    {
      userId: user._id,
      email: user.email,
      userType: userType,
      purpose: "password-reset",
    },
    process.env.RESET_TOKEN_SECRET || process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "15m" } // Reset token expires in 15 minutes
  );

  return res.status(200).json(
    new apiResponse(
      200,
      {
        resetToken,
        expiresIn: "15 minutes",
        message: "OTP verified successfully",
      },
      "OTP verified. You can now reset your password."
    )
  );
};

// Reset Password with Token (via Bearer header)
const resetPassword = asyncHandler(async (req, res) => {
  const { newPassword, confirmPassword } = req.body;

  // Extract reset token from Authorization header
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new apiError(401, "Reset token is required in Authorization header");
  }

  const resetToken = authHeader.substring(7); // Remove "Bearer " prefix

  if (!resetToken) {
    throw new apiError(401, "Invalid or empty reset token");
  }

  if (!newPassword || !confirmPassword) {
    throw new apiError(400, "New password and confirm password are required");
  }

  if (newPassword !== confirmPassword) {
    throw new apiError(400, "New password and confirm password do not match");
  }

  if (newPassword.length < 6) {
    throw new apiError(400, "Password must be at least 6 characters long");
  }

  // Verify reset token
  let decoded;
  try {
    decoded = jwt.verify(
      resetToken,
      process.env.RESET_TOKEN_SECRET || process.env.ACCESS_TOKEN_SECRET
    );
  } catch (error) {
    throw new apiError(401, "Invalid or expired reset token");
  }

  if (decoded.purpose !== "password-reset") {
    throw new apiError(401, "Invalid reset token");
  }

  // Find user based on userType from token
  let user;
  if (decoded.userType === "provider") {
    user = await Provider.findById(decoded.userId);
  } else {
    user = await User.findById(decoded.userId);
  }

  if (!user) {
    throw new apiError(404, "User not found");
  }

  if (user.email !== decoded.email) {
    throw new apiError(401, "Invalid reset token");
  }

  // Update password
  user.password = newPassword; // Will be hashed by pre-save middleware
  user.refreshToken = undefined; // Invalidate all refresh tokens
  await user.save();

  // Send confirmation email
  try {
    await emailService.sendPasswordResetConfirmation(user.email, user.fullname);
  } catch (error) {
    console.error("Failed to send confirmation email:", error);
    // Don't throw error here as password was already reset successfully
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { message: "Password reset successful" },
        "Password has been reset successfully. Please login with your new password."
      )
    );
});

export const checkAuth = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId).select("-password");
    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: User not found" });
    }
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const OtpVerify = async (req, res) => {
  const { email, otp } = req.body;
  const existingUser = await userModel.findOne({ email });
  if (existingUser) {
    if (existingUser.otp == otp) {
      existingUser.isVerify = true;
      await existingUser.save();
      return res
        .status(200)
        .send({ success: true, error: false, message: "OTP Verify" });
    } else {
      return res.status(403).send({
        error: true,
        success: false,
        message: "Invalid Otp or Expired",
      });
    }
  } else {
    return res
      .status(403)
      .send({ error: true, success: false, message: "User Not found" });
  }
};

export const ResendOtp = async (req, res) => {
  const { email } = req.body;
  const existingUser = await userModel.findOne({ email });
  const verifyCode = Math.floor(100000 + Math.random() * 900000).toString();

  if (existingUser) {
    let sendOtp = await userModel.findOneAndUpdate(
      { email },
      { $set: { otp: verifyCode } },
      { new: true }
    );
    setTimeout(async () => {
      let sendOtp = await userModel.findOneAndUpdate(
        { email },
        { $set: { otp: null } },
        { new: true }
      );
      await existingUser.save();
    }, 120000);
    SendOtp(email, verifyCode);
    return res.status(201).send({
      success: true,
      message: "Otp Resend Successfully",
    });
  } else {
    return res.status(403).send({ success: false, message: "User Not found" });
  }
};
