const nodemailer = require("nodemailer");
const { OAuth2Client } = require("google-auth-library");
const fs = require('fs');
const path = require('path');

const emailCredentials = require("../runtime-config").googleAuth;
const {
    client_id, client_secret, refresh_token
} = emailCredentials;

const contactEmail = "mehar.kapoorr@gmail.com";
const senderEmail = process.env.MOVEL_MAIL_FROM || contactEmail;

const createTransporter = async () => {

    const oauth2Client = new OAuth2Client(
        client_id,
        client_secret,
        "https://developers.google.com/oauthplayground"
    );

    oauth2Client.setCredentials({
        refresh_token: refresh_token
    });

    const accessToken = await new Promise((resolve, reject) => {
        oauth2Client.getAccessToken((err, token) => {
            if (err) {
                console.log(err);
                reject("Failed to create access token :(");
            }
            resolve(token);
        });
    });

    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            type: "OAuth2",
            user: senderEmail,
            accessToken,
            clientId: client_id,
            clientSecret: client_secret,
            refreshToken: refresh_token,
        },
    });

    return transporter;
};

let emailTransporter;
const getTransporter = async () => {
    if (!emailTransporter) {
        emailTransporter = createTransporter();
    }
    return emailTransporter;
}

const getEmailContent = (folder) => {
    if (typeof folder !== 'string' || !/^newsletter-[a-z0-9-]+$/i.test(folder)) {
        throw new Error('Invalid newsletter template name');
    }

    // Read the email template
    const emailTemplateHTMLPath = path.join(__dirname, folder, 'emailTemplate.html');
    const emailTemplateHTML = fs.readFileSync(emailTemplateHTMLPath, 'utf8');
    const emailTemplatePath = path.join(__dirname, folder, 'emailTemplate.txt');
    const emailTemplate = fs.readFileSync(emailTemplatePath, 'utf8');

    const emailSubjectPath = path.join(__dirname, folder, 'subject.txt');
    const emailSubject = fs.readFileSync(emailSubjectPath, 'utf8');
    const subject = emailSubject.trim().replace(/\s+/g, ' ');

    return {
        text: emailTemplate,
        html: emailTemplateHTML,
        subject
    }
}

const sendEmail = async (email, subject, html, text) => {

    let transporter = await getTransporter();
    await transporter.sendMail({
        subject: subject,
        text: text,
        html: html,
        to: email,
        from: { name: 'Movel', address: senderEmail },
        replyTo: contactEmail
    });

}

module.exports = {
    getEmailContent,
    sendEmail
};