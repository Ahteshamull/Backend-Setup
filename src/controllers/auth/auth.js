export const signup = async (req, res) => {
  res.send({ message: "Registration endpoint" });
};

export const login = async (req, res) => {
  res.send({ message: "Login endpoint" });
};

export const allUser = async (req, res) => {
  res.send({ message: "All users endpoint" });
};

export const OtpVerify = async (req, res) => {
  res.send({ message: "OTP verify endpoint" });
};

export const ResendOtp = async (req, res) => {
  res.send({ message: "Resend OTP endpoint" });
};
