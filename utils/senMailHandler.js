const nodemailer = require("nodemailer");

// Create a transporter using Ethereal test credentials.
// For production, replace with your actual SMTP server details.
const transporter = nodemailer.createTransport({
    host: "sandbox.smtp.mailtrap.io",
    port: 25,
    secure: false, // Use true for port 465, false for port 587
    auth: {
        user: "f98a54189a063c",
        pass: "594b20457bc553",
    },
});
//http://localhost:3000/api/v1/auth/resetpassword/a87edf6812f235e997c7b751422e6b2f5cd95aa994c55ebeeb931ca67214d645

// Send an email using async/await;
module.exports = {
    sendMail: async function (to, subject, text, html) {
        const info = await transporter.sendMail({
            from: 'admin@hehehe.com',
            to: to,
            subject: subject,
            text: text, // Plain-text version of the message
            html: html, // HTML version of the message
        });
    }
}