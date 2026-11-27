// import express from 'express'
// import { body, validationResult } from 'express-validator'
// import Project from '../models/Project.js'
// import { auth } from '../middleware/auth.js'

// const router = express.Router()

// // Get all projects for authenticated user
// router.get('/', auth, async (req, res) => {
//   try {
//     const projects = await Project.find({ userId: req.user._id }).sort({ createdAt: -1 })
//     res.json(projects)
//   } catch (error) {
//     console.error('Get projects error:', error)
//     res.status(500).json({ message: 'Server error' })
//   }
// })

// // Create new project
// router.post('/', auth, [
//   body('title').trim().isLength({ min: 1 }).withMessage('Project title is required')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req)
//     if (!errors.isEmpty()) {
//       return res.status(400).json({ message: errors.array()[0].msg })
//     }

//     const { title, description, techStack, githubLink, liveLink, imageUrl,startDate,endDate,status,category } = req.body

//     const project = new Project({
//       userId: req.user._id,
//       title,
//       description,
//       techStack: techStack || [],
//       githubLink,
//       liveLink,
//       imageUrl,
//       startDate,
//       endDate,
//       status,
//       category
//     })

//     await project.save()

//     res.status(201).json({
//       message: 'Project created successfully',
//       project
//     })
//   } catch (error) {
//     console.error('Create project error:', error)
//     res.status(500).json({ message: 'Server error' })
//   }
// })

// // Update project
// router.put('/:id', auth, [
//   body('title').trim().isLength({ min: 1 }).withMessage('Project title is required')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req)
//     if (!errors.isEmpty()) {
//       return res.status(400).json({ message: errors.array()[0].msg })
//     }

//     const { title, description, techStack, githubLink, liveLink, imageUrl, startDate, endDate, status, category } = req.body

//     const project = await Project.findOneAndUpdate(
//       { _id: req.params.id, userId: req.user._id },
//       {
//         title,
//         description,
//         techStack: techStack || [],
//         githubLink,
//         liveLink,
//         imageUrl,
//         startDate,
//         endDate,
//         status,
//         category
//       },
//       { new: true }
//     )

//     if (!project) {
//       return res.status(404).json({ message: 'Project not found' })
//     }

//     res.json({
//       message: 'Project updated successfully',
//       project
//     })
//   } catch (error) {
//     console.error('Update project error:', error)
//     res.status(500).json({ message: 'Server error' })
//   }
// })

// // Delete project
// router.delete('/:id', auth, async (req, res) => {
//   try {
//     const project = await Project.findOneAndDelete({
//       _id: req.params.id,
//       userId: req.user._id
//     })

//     if (!project) {
//       return res.status(404).json({ message: 'Project not found' })
//     }

//     res.json({ message: 'Project deleted successfully' })
//   } catch (error) {
//     console.error('Delete project error:', error)
//     res.status(500).json({ message: 'Server error' })
//   }
// })

// export default router



import express from "express";
import { body, param } from "express-validator";

import { auth } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validateRequest.js";

import {
  getProjects,
  getPublicProjects,
  createProject,
  updateProject,
  deleteProject,
} from "../controller/project.controller.js";

const router = express.Router();

// Reusable validators
const projectValidators = [
  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string")
    .isLength({ max: 2000 })
    .withMessage("Description cannot exceed 2000 characters"),

  body("techStack")
    .optional()
    .isArray({ max: 20 })
    .withMessage("Maximum 20 technologies are allowed"),

  body("techStack.*")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 40 })
    .withMessage("Each technology must be between 1 and 40 characters"),

  body("githubLink")
    .optional()
    .isString()
    .trim()
    .custom((value) => {
      if (!value) return true;

      try {
        const url = new URL(value);
        return (
          ["http:", "https:"].includes(url.protocol) &&
          url.hostname === "github.com"
        );
      } catch {
        return false;
      }
    })
    .withMessage("Enter a valid GitHub URL"),

  body("liveLink")
    .optional()
    .isString()
    .trim()
    .isURL({ protocols: ["http", "https"], require_protocol: true })
    .withMessage("Enter a valid live project URL"),

  body("imageUrl")
    .optional()
    .isString()
    .isLength({ max: 1000 })
    .withMessage("Image URL is too long"),

  body("category")
    .optional()
    .isIn(["web", "mobile", "design", "backend", "fullstack", "other"])
    .withMessage("Invalid project category"),

  body("status")
    .optional()
    .isIn(["draft", "published", "featured"])
    .withMessage("Invalid project status"),

  body("startDate")
    .optional()
    .isDate({ format: "YYYY-MM-DD", strictMode: true })
    .withMessage("Invalid start date"),

  body("endDate")
    .optional()
    .isDate({ format: "YYYY-MM-DD", strictMode: true })
    .withMessage("Invalid end date"),
];

const titleValidator = body("title")
  .exists()
  .withMessage("Project title is required")
  .bail()
  .isString()
  .withMessage("Title must be a string")
  .trim()
  .isLength({ min: 2, max: 100 })
  .withMessage("Title must be between 2 and 100 characters");

const updateTitleValidator = body("title")
  .optional()
  .isString()
  .withMessage("Title must be a string")
  .trim()
  .isLength({ min: 2, max: 100 })
  .withMessage("Title must be between 2 and 100 characters");

const projectIdValidator = param("id")
  .isMongoId()
  .withMessage("Invalid project ID");


// PUBLIC PORTFOLIO PROJECTS
router.get(
  "/public/:username",
  getPublicProjects
);


// DASHBOARD PROJECTS
router.get(
  "/",
  auth,
  getProjects
);


// CREATE PROJECT
router.post(
  "/",
  auth,
  [
    titleValidator,
    ...projectValidators,
  ],
  validateRequest,
  createProject
);


// UPDATE PROJECT
router.put(
  "/:id",
  auth,
  [
    projectIdValidator,
    updateTitleValidator,
    ...projectValidators,
  ],
  validateRequest,
  updateProject
);


// DELETE PROJECT
router.delete(
  "/:id",
  auth,
  projectIdValidator,
  validateRequest,
  deleteProject
);

export default router;
