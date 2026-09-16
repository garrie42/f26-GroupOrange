# PatientPath Design System

The PatientPath design system provides shared styling and reusable React components for the frontend. The goal is to keep pages consistent as different team members build features throughout the project.

## Design Tokens

Global design tokens are located in:

`frontend/src/styles/design-system.css`

The design system defines the shared PatientPath color palette, typography, spacing, border radius, and shadows. Components should use these variables instead of creating duplicate styles whenever possible.

## Shared Components

Reusable components are located in:

`frontend/src/components/`

### Button

Used for primary and secondary actions.

```jsx
import Button from "../components/Button";

<Button>Submit</Button>
<Button variant="secondary">Cancel</Button>
```

Available variants:

- `primary`
- `secondary`

The Button component also supports `type`, `disabled`, `onClick`, and `className`.

### Input

Provides consistent styling for form fields.

```jsx
import Input from "../components/Input";

<Input
  label="Patient Name"
  name="patientName"
  placeholder="Enter patient name"
/>
```

The Input component supports labels, placeholders, input types, required fields, disabled fields, and error messages.

### Card

Used to group related information and content.

```jsx
import Card from "../components/Card";

<Card
  title="Referral Details"
  subtitle="Current referral information"
>
  Referral content goes here.
</Card>
```

The Card component supports a title, subtitle, custom content, and additional CSS classes.

### Badge

Used to visually identify referral statuses and other short labels.

```jsx
import Badge from "../components/Badge";

<Badge variant="warning">Pending</Badge>
<Badge variant="info">In Review</Badge>
<Badge variant="success">Accepted</Badge>
<Badge variant="neutral">Complete</Badge>
<Badge variant="error">Escalated</Badge>
```

Available variants:

- `info`
- `success`
- `warning`
- `error`
- `neutral`

These variants can be used to create consistent visual indicators for referral statuses throughout PatientPath.

### Modal

Used when information or an action needs to appear over the current page.

```jsx
import Modal from "../components/Modal";

<Modal
  isOpen={modalOpen}
  onClose={() => setModalOpen(false)}
  title="Referral Details"
>
  Modal content goes here.
</Modal>
```

The parent component controls whether the Modal is displayed using the `isOpen` property.

The Modal can be closed by clicking the close button, clicking outside of the modal, or using another element connected to the `onClose` function.

## Component Preview

A component preview is available through the Design System route in the frontend.

The preview demonstrates the shared:

- Button
- Input
- Card
- Badge
- Modal

components together and can be used to visually check that shared components are rendering correctly.

## Design System Guidelines

Use the shared components whenever possible instead of recreating buttons, inputs, cards, badges, or modals on individual pages.

Use variables from `design-system.css` for colors, typography, spacing, borders, and shadows so PatientPath maintains a consistent interface across pages.

New shared components should follow the existing `pp-` CSS naming convention.

When adding or changing a shared component, test the component through the Design System preview before using it throughout the application.

## File Structure

The shared design system is organized as follows:

```text
frontend/src/
├── components/
│   ├── Badge.jsx
│   ├── Button.jsx
│   ├── Card.jsx
│   ├── Input.jsx
│   ├── Modal.jsx
│   └── components.css
├── pages/
│   └── ComponentDemo.jsx
└── styles/
    └── design-system.css
```

## Current Design System Components

The initial PatientPath shared component library includes:

1. Button
2. Input
3. Card
4. Badge
5. Modal

These components provide a foundation for maintaining a consistent interface as additional PatientPath features and pages are developed.