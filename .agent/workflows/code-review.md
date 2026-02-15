---
description: Automated workflow for reviewing code changes (PRs or modules) against project standards.
---

# Code Review Workflow

This workflow orchestrates a comprehensive code review process, combining automated checks (lint, test) with deep architectural and code quality analysis using the **Code Reviewer Skill**.

## 1. Preparation

// turbo

1. **Pull Latest Changes**: Ensure you are on the correct branch and have the latest changes.

    ```bash
    git pull origin main
    ```

## 2. Review Process

1. **Load Skills**:
    - Read `.agent/skills/clean_architecture/SKILL.md` (if available).
    - Read `.agent/skills/code_review/SKILL.md`.

2. **Analyze Module/PR**:
    - **Context**: Identify the files changed or the module directory specified by the user.
    - **Action**: Act as the **Code Reviewer Agent** and analyze the code against the skills loaded in step 3.
    - **Focus Areas**:
        - **Strict Layer Boundaries**: Domain -> Application -> Infra (No skipping, no back-references).
        - **Business Logic**: Must be in Use Cases, NEVER in Controllers or Repositories.
        - **Dependency Rule**: No cross-domain Infrastructure access.
        - **Naming Conventions**: PascalCase classes, kebab-case files.
        - **Security**: `requirePermission` checks, `clerkClient` usage.
        - **Database**: Hard deletes, `returning()` clauses.

## 3. Reporting

1. **Generate Report**:
    - Output a markdown report summarizing the findings.
    - **Violations**: Critical issues that must be fixed (Architecture, Security).
    - **Suggestions**: Improvements for clean code or performance.
    - **Commendations**: Good practices observed.

2. **User Feedback**:
    - Ask the user if they want to apply fixes for any simple violations automatically.
