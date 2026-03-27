var express = require("express");
var router = express.Router();
let { checkLogin, CheckPermission } = require('../utils/authHandler')
let { userCreateValidator
    , userUpdateValidator
    , handleResultValidator } = require('../utils/validatorHandler')
let userController = require("../controllers/users");
let userModel = require("../schemas/users");
let roleModel = require("../schemas/roles");
const ExcelJS = require('exceljs');
const path = require('path');
const crypto = require('crypto');
const { sendMail } = require('../utils/senMailHandler');


router.get("/", checkLogin, CheckPermission("ADMIN")
    , async function (req, res, next) {
        let users = await userController.GetAllUser();
        res.send(users);
    });

router.get("/:id", async function (req, res, next) {
    try {
        let result = await userModel
            .find({ _id: req.params.id, isDeleted: false })
        if (result.length > 0) {
            res.send(result);
        }
        else {
            res.status(404).send({ message: "id not found" });
        }
    } catch (error) {
        res.status(404).send({ message: "id not found" });
    }
});

router.post("/", userCreateValidator, handleResultValidator,
    async function (req, res, next) {
        try {
            let newItem = userController.CreateAnUser(
                req.body.username,
                req.body.password, req.body.email, req.body.fullName,
                req.body.avatarUrl, req.body.role, req.body.status, req.body.loginCount
            )
            await newItem.save();

            // populate cho đẹp
            let saved = await userModel
                .findById(newItem._id)
            res.send(saved);
        } catch (err) {
            res.status(400).send({ message: err.message });
        }
    });

router.put("/:id", userUpdateValidator, handleResultValidator, async function (req, res, next) {
    try {
        let id = req.params.id;
        //c1
        let updatedItem = await
            userModel.findByIdAndUpdate(id, req.body, { new: true });

        if (!updatedItem)
            return res.status(404).send({ message: "id not found" });
        //c2
        // let updatedItem = await userModel.findById(id);
        // if (updatedItem) {
        //     let keys = Object.keys(req.body);
        //     for (const key of keys) {
        //         getUser[key] = req.body[key]
        //     }
        // }
        // await updatedItem.save()
        let populated = await userModel
            .findById(updatedItem._id)
        res.send(populated);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

router.delete("/:id", async function (req, res, next) {
    try {
        let id = req.params.id;
        let updatedItem = await userModel.findByIdAndUpdate(
            id,
            { isDeleted: true },
            { new: true }
        );
        if (!updatedItem) {
            return res.status(404).send({ message: "id not found" });
        }
        res.send(updatedItem);
    } catch (err) {
        res.status(400).send({ message: err.message });
    }
});

router.post("/import", async function (req, res, next) {
    try {
        const workbook = new ExcelJS.Workbook();
        const filePath = path.join(__dirname, '../uploads/user.xlsx');
        await workbook.xlsx.readFile(filePath);
        const worksheet = workbook.getWorksheet(1);

        const userRole = await roleModel.findOne({ name: 'user' });
        if (!userRole) {
            return res.status(400).send({ message: "Role 'user' not found in database" });
        }

        const results = [];
        const rows = [];
        
        worksheet.eachRow((row, rowNumber) => {
            if (rowNumber > 1) { // Skip header
                rows.push(row);
            }
        });

        for (const row of rows) {
            try {
                const usernameCell = row.getCell(1);
                const emailCell = row.getCell(2);

                const getCellValue = (cell) => {
                    if (!cell.value) return cell.text?.trim() || "";
                    if (typeof cell.value === 'object') {
                        return (cell.value.text || cell.value.result || cell.value.toString())?.trim();
                    }
                    return cell.value.toString().trim();
                };

                const username = getCellValue(usernameCell);
                const email = getCellValue(emailCell);

                if (username && email) {
                    // Check if user already exists
                    const existingUser = await userModel.findOne({ $or: [{ username }, { email }] });
                    if (existingUser) {
                        results.push({ username, email, status: 'failed', reason: 'User or email already exists' });
                        continue;
                    }

                    // Random password 16 chars
                    const password = crypto.randomBytes(8).toString('hex');

                    const newUser = userController.CreateAnUser(
                        username,
                        password,
                        email,
                        userRole._id,
                        "", // fullName
                        "https://i.sstatic.net/l60Hf.png", // avatarUrl
                        true, // status
                        0 // loginCount
                    );

                    await newUser.save();

                    // Send email
                    await sendMail(
                        email,
                        "Account Created Successfully",
                        `Welcome ${username}! Your account has been created. Your password is: ${password}`,
                        `<p>Welcome <b>${username}</b>!</p><p>Your account has been created. Your password is: <code>${password}</code></p>`
                    );

                    results.push({ username, email, status: 'success' });
                }
            } catch (rowError) {
                console.error("Error processing row:", rowError.message);
                results.push({ 
                    status: 'failed', 
                    reason: rowError.message 
                });
            }
        }

        res.send({ message: "Import process finished", results });
    } catch (err) {
        console.error(err);
        res.status(500).send({ message: err.message });
    }
});

module.exports = router;