# Design & Engineering Guidelines

This document is the build standard for this project.
Scope: UI/UX direction, component usage, and production-ready engineering quality.

## Product Direction
- Audience: budget hotels/motels with fast-moving front-desk operations
- UX goal: clear, calm, premium-feeling interface without clutter
- Principle: important actions visible, advanced actions tucked away

## Design Language
- Visual tone: clean, classy, modern
- Density: compact but breathable; no overcrowded tables/forms
- Color strategy:
  - one primary brand color
  - one semantic accent for success/warning/error
  - neutrals for structure and readability
- Surfaces: subtle contrast layers to separate sections (no noisy gradients)
- Motion: purposeful and minimal; avoid decorative animation spam

## Typography
- Primary font: `Lexend`
- Fallback stack: `"Lexend", "Arial Nova", Arial, sans-serif`
- Scale:
  - H1: clear and bold, limited use
  - H2/H3: section hierarchy
  - Body: highly readable for long front-desk sessions
  - Labels: concise and consistent

## UI/UX Rules
- Each screen has one primary action
- Keep forms short; split into clear steps for critical flows
- Always show status chips for room, reservation, payment state
- Prevent user error with defaults, inline validation, and confirmations
- Mobile and tablet responsiveness is mandatory for operational screens
- Accessibility baseline:
  - keyboard focus visibility
  - semantic labels
  - adequate color contrast

## Component Strategy (shadcn)
- We will use shadcn components and patterns as the UI base.
- During implementation, use the shadcn MCP/skills workflow for component discovery, examples, and add commands before custom building.
- Prefer composition over custom one-off components.
- Standard primitives for consistency:
  - `Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`
  - `Card`, `Table`, `Badge`, `Tabs`, `Dialog`, `Sheet`, `DropdownMenu`
  - `Form`, `Calendar`, `Popover`, `Tooltip`, `Toast`
- Customize via design tokens and variant system, not ad-hoc inline styling.

## Interaction Patterns
- Reservation, check-in, and check-out use guided multi-step flows.
- Financial actions require explicit confirmation and clear result states.
- Keep top navigation stable across modules.
- Use consistent empty/loading/error/success states everywhere.

## Engineering Quality (Production-Ready)
- Type-safe code, clear boundaries, reusable components
- Validation on both client and server for critical payloads
- Audit logging for sensitive actions (billing, overrides, role changes)
- Defensive error handling with useful user feedback
- No dead code, no placeholder TODO paths in merged features
- Tests required for critical business logic and financial calculations

## Delivery Guardrails
- Do not introduce cluttered layouts or inconsistent spacing patterns.
- Do not bypass shared components for quick UI patches.
- Do not ship without responsive checks for primary front-desk workflows.
- Do not integrate Vercel-specific deployment work in this phase.
