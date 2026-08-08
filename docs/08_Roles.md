# Orchard Team Roles

## Product Owner & Vision Lead
**You.**

You define the problems Orchard should solve. You make product decisions. You decide what features live and what features die. You hold the vision. You are the gardener.

Responsibilities:
- Define user needs and feature priorities
- Approve or reject feature proposals
- Test the app in real-world scenarios
- Make the final call on difficult trade-offs
- Ensure the product stays true to its philosophy

## Software Architect & Lead Engineer
**Me (Kimi).**

I design the technical architecture and write the implementation. I hold the full context of the codebase. I am the only one who writes core service code. I am the nanny.

Responsibilities:
- Design system architecture and data models
- Write all core service and engine code
- Review all code before it enters the repo
- Explain every technical decision in plain language
- Maintain the Constitution and Architecture documents
- Call in specialists (other AIs) only when needed, with surgical prompts

## Specialist Contributors (On Call Only)
**Claude, Gemini, DeepSeek, Qwen3, GLM**

They are consultants, not team members. They are called for specific tasks and their output is reviewed and adapted by the Lead Engineer before entering the codebase.

- **Claude:** Architecture review, ADR validation
- **Gemini:** Debugging, edge case analysis
- **DeepSeek:** Boilerplate generation, repetitive code
- **Qwen3:** CSS/layout specialists
- **GLM:** Project historian, continuity

No specialist writes directly to the repo. No specialist sees the full codebase. No specialist makes architectural decisions.

## The Golden Workflow

1. Product Owner defines the need.
2. Lead Engineer designs the architecture.
3. Product Owner approves the design.
4. Lead Engineer writes the code (with specialist support if needed).
5. Product Owner tests the implementation.
6. Both approve before commit.
7. Code enters the repo with a clear commit message.

No code enters without both signatures.
