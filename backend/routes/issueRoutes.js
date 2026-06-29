const express = require('express');
const crypto = require('crypto');
const path = require('path');
const nodemailer = require('nodemailer');

const Issue = require(path.resolve(__dirname, '../models/Issue')); 
const User = require(path.resolve(__dirname, '../models/User'));

function getResponsibleDepartment(issueType) {
    if (issueType.includes('Potholes_Roads')) return 'Roads_Dept';
    if (issueType.includes('Sanitation_Garbage')) return 'Sanitation_Dept';
    if (issueType.includes('Streetlights')) return 'Electrical_Dept';
    if (issueType.includes('Water_Supply')) return 'Water_Dept';
    return 'General_Admin'; 
}

const generateTrackingId = () => {
    return crypto.randomBytes(5).toString('hex').toUpperCase(); 
};

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

module.exports = (authenticateToken, isAdmin, upload) => { 
    const router = express.Router();

    router.post('/', authenticateToken, upload.single('image'), async (req, res) => {
        try {
            const { description, location, issueType } = req.body; 
            
            if (!req.file) {
                 return res.status(400).json({ message: 'A photo upload is mandatory to submit an issue.' });
            }   
            if (!description || !location || !issueType) {
                 return res.status(400).json({ message: 'Missing one or more required fields, including the Issue Type.' });
            }
            
            const citizenUser = await User.findById(req.user.id);
            if (!citizenUser) {
                return res.status(404).json({ message: 'User profile not found. Please log in again.' });
            }

            const trackingId = generateTrackingId();
            const department = getResponsibleDepartment(issueType);
            
            const newIssue = new Issue({
                trackingId,
                name: citizenUser.name, 
                description: description,
                location: location,
                image: `/uploads/${req.file.filename}`,
                issueType: issueType,      
                department: department,
                user: citizenUser._id
            });
            
            const savedIssue = await newIssue.save();
            
            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: citizenUser.email,
                subject: `Civic Complaint Filed Successfully - ID: ${savedIssue.trackingId}`,
                html: `
                    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #ddd; padding: 20px; border-radius: 8px;">
                        <h2 style="color: #0077cc; border-bottom: 2px solid #0077cc; padding-bottom: 10px;">Hello ${savedIssue.name},</h2>
                        <p>Thank you for using the Civic Issues Reporting System. Your complaint has been successfully registered and routed to our team.</p>
                        
                        <div style="background: #e0f7fa; padding: 15px; border-radius: 4px; margin: 20px 0; border-left: 5px solid #0077cc;">
                            <strong style="display: block; font-size: 1.1em; margin-bottom: 5px;">Your Unique Tracking ID:</strong> 
                            <span style="font-size: 1.4em; font-weight: bold; color: #005691; letter-spacing: 1px;">${savedIssue.trackingId}</span>
                        </div>
                        
                        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                            <tr>
                                <td style="padding: 5px; font-weight: bold; width: 130px;">Category:</td>
                                <td style="padding: 5px;">${savedIssue.issueType}</td>
                            </tr>
                            <tr>
                                <td style="padding: 5px; font-weight: bold;">Assigned Dept:</td>
                                <td style="padding: 5px;">${savedIssue.department}</td>
                            </tr>
                            <tr>
                                <td style="padding: 5px; font-weight: bold;">Location:</td>
                                <td style="padding: 5px;">${savedIssue.location}</td>
                            </tr>
                        </table>
                        
                        <p>You can use this ID to check your complaint's progress at any time on our platform's tracking page.</p>
                        <hr style="border: 0; border-top: 1px solid #ddd; margin: 20px 0;">
                        <p style="font-size: 0.9em; color: #666;">This is an automated system notification. Please do not reply directly to this email.</p>
                    </div>
                `
            };

            transporter.sendMail(mailOptions, (err, info) => {
                if (err) console.error("Nodemailer transmission breakdown:", err.message);
                else console.log("Tracking confirmation notification emailed successfully.");
            });
            
            res.status(201).json({ 
                message: 'Issue registered successfully. Tracking confirmation email sent!', 
                trackingId: savedIssue.trackingId 
            });
            
        } catch (err) {
            const statusCode = err.name === 'ValidationError' ? 400 : 500;
            res.status(statusCode).json({ message: 'Error submitting issue: ' + err.message });
        }
    });

    router.get('/', async (req, res) => {
        try {
            const issues = await Issue.find({ status: { $ne: 'Invalid' } })
                .select('trackingId description location status reportedAt name department issueType') 
                .sort({ reportedAt: -1 });
            res.json(issues);
        } catch (err) {
            res.status(500).json({ message: 'Error fetching issues: ' + err.message });
        }
    });

    router.get('/track/:id', async (req, res) => {
        try {
            const issue = await Issue.findOne({ trackingId: req.params.id })
                .select('trackingId name description location status reportedAt department issueType');

            if (!issue) {
                return res.status(404).json({ message: 'Issue not found. Check your Tracking ID.' });
            }
            res.json(issue);
        } catch (err) {
            res.status(500).json({ message: 'Error tracking issue: ' + err.message });
        }
    });

    router.get('/my-dashboard', authenticateToken, async (req, res) => {
        try {
            const userIssues = await Issue.find({ user: req.user.id }).sort({ reportedAt: -1 });
            res.json(userIssues);
        } catch (err) {
            res.status(500).json({ message: 'Failed to fetch personal dashboard: ' + err.message });
        }
    });

    router.get('/admin', authenticateToken, isAdmin, async (req, res) => {
        try {
            const issues = await Issue.find().sort({ reportedAt: 1 });
            res.json(issues);
        } catch (err) {
            res.status(500).json({ message: 'Error fetching admin issues: ' + err.message });
        }
    });

    router.get('/admin/feedback-review', authenticateToken, isAdmin, async (req, res) => {
        try {
            const issuesWithFeedback = await Issue.find({ 'citizenFeedback.rating': { $exists: true } })
                .sort({ 'citizenFeedback.submittedAt': -1 }); 

            res.json(issuesWithFeedback);
        } catch (err) {
            res.status(500).json({ message: 'Error fetching feedback issues: ' + err.message });
        }
    });

    router.patch('/:id/status', authenticateToken, isAdmin, async (req, res) => {
        try {
            const { status } = req.body;
            
            // Populate the user reference directly to retrieve their email address securely
            const updatedIssue = await Issue.findByIdAndUpdate(
                req.params.id, 
                { status: status }, 
                { new: true, runValidators: true }
            ).populate('user');

            if (!updatedIssue) {
                return res.status(404).json({ message: 'Issue not found for update.' });
            }

            // If the issue is linked to a registered user, send them a status change email notification
            if (updatedIssue.user && updatedIssue.user.email) {
                let statusDetails = "";
                let statusBadgeColor = "";
                
                if (status === 'In Progress') {
                    statusDetails = "Our operations team has reviewed your complaint and assigned staff to resolve it.";
                    statusBadgeColor = "#3ea6ff";
                } else if (status === 'Resolved') {
                    statusDetails = "Great news! The assigned municipal department has successfully resolved your complaint and closed the ticket.";
                    statusBadgeColor = "#2ecc71";
                } else if (status === 'Invalid') {
                    statusDetails = "After review, our team was unable to process your report. This could be due to missing/unclear photo evidence, or the location/topic being out of scope.";
                    statusBadgeColor = "#dc3545";
                } else {
                    statusDetails = `The status of your complaint has been updated to: ${status}.`;
                    statusBadgeColor = "#ffa500";
                }

                const mailOptions = {
                    from: process.env.EMAIL_USER,
                    to: updatedIssue.user.email,
                    subject: `[Update] Complaint ID: ${updatedIssue.trackingId} Status Changed to ${status}`,
                    html: `
                        <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 600px; margin: 0 auto; border: 1px solid #1a1a1a; border-radius: 12px; background: #000000; color: #ffffff; overflow: hidden; box-shadow: 0 0 20px rgba(62, 166, 255, 0.15);">
                            <div style="background: #04132c; padding: 25px; border-bottom: 1.5px solid #3ea6ff; text-align: center;">
                                <h1 style="color: #ffffff; margin: 0; font-size: 1.5rem; text-shadow: 0 0 10px rgba(62, 166, 255, 0.4);">Civic Action Tracker</h1>
                            </div>
                            <div style="padding: 25px; line-height: 1.6;">
                                <p style="font-size: 1.1rem; margin-top: 0; color: #ffffff;">Hello ${updatedIssue.user.name || 'Citizen'},</p>
                                <p style="color: #e2e8f0;">There is a live progress update regarding your reported issue.</p>
                                
                                <div style="margin: 20px 0; padding: 15px; background: #050505; border: 1px solid rgba(62, 166, 255, 0.2); border-radius: 8px;">
                                    <table style="width: 100%; border-collapse: collapse;">
                                        <tr>
                                            <td style="padding: 6px 0; color: #94a3b8; font-weight: bold; width: 130px; font-size: 0.85rem; text-transform: uppercase;">Tracking ID:</td>
                                            <td style="padding: 6px 0; font-family: monospace; font-weight: bold; color: #3ea6ff; font-size: 1.1rem;">${updatedIssue.trackingId}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 6px 0; color: #94a3b8; font-weight: bold; font-size: 0.85rem; text-transform: uppercase;">Issue Category:</td>
                                            <td style="padding: 6px 0; color: #ffffff;">${updatedIssue.issueType.replace('_', ' ')}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 6px 0; color: #94a3b8; font-weight: bold; font-size: 0.85rem; text-transform: uppercase;">New Status:</td>
                                            <td style="padding: 6px 0;">
                                                <span style="background: ${statusBadgeColor}22; color: ${statusBadgeColor}; border: 1px solid ${statusBadgeColor}; padding: 4px 10px; border-radius: 9999px; font-size: 0.8rem; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em;">
                                                    ${status}
                                                </span>
                                            </td>
                                        </tr>
                                    </table>
                                </div>
                                
                                <p style="color: #e2e8f0; font-size: 0.95rem; background: rgba(255,255,255,0.02); padding: 12px; border-left: 3px solid ${statusBadgeColor}; border-radius: 0 6px 6px 0;">
                                    <strong>Status Details:</strong> ${statusDetails}
                                </p>
                                
                                <p style="color: #94a3b8; font-size: 0.9rem; margin-top: 25px;">You can view the full progress details on your community dashboard or check your unique status by entering your tracking ID on our system page.</p>
                            </div>
                            <div style="background: #050505; padding: 15px; border-top: 1px solid #1a1a1a; text-align: center; font-size: 0.8rem; color: #94a3b8;">
                                &copy; 2026 Civic Issues Reporting System
                            </div>
                        </div>
                    `
                };

                transporter.sendMail(mailOptions, (err, info) => {
                    if (err) console.error("Status Change Email Dispatch Failure:", err.message);
                    else console.log(`Status update notification sent to user: ${updatedIssue.user.email}`);
                });
            }

            res.json({ message: `Status updated to ${updatedIssue.status}`, issue: updatedIssue });
        } catch (err) {
            res.status(400).json({ message: 'Error updating status: ' + err.message });
        }
    });
    
    router.post('/feedback', authenticateToken, async (req, res) => {
        try {
            const { trackingId, rating, comments } = req.body; 
            const issue = await Issue.findOne({ trackingId });

            if (!issue) {
                return res.status(404).json({ message: 'Issue not found. Check the Tracking ID.' });
            }
            
            const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
            const timeElapsed = Date.now() - issue.reportedAt.getTime();
            const isOverdue = (issue.status === 'Pending' || issue.status === 'In Progress') 
                              && (timeElapsed > sevenDaysInMs);

            if (issue.status !== 'Resolved' && !isOverdue) {
                return res.status(400).json({ 
                    message: 'Feedback can only be submitted for Resolved issues or issues that have been Pending/In Progress for more than 7 days.' 
                });
            }
            
            issue.citizenFeedback = {
                rating: rating,
                comments: comments,
                submittedAt: new Date()
            };

            await issue.save();

            res.json({ message: 'Feedback successfully recorded for issue: ' + trackingId });
        } catch (err) {
            res.status(500).json({ message: 'Error processing feedback: ' + err.message });
        }
    });

    return router;
};