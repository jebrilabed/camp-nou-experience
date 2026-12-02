import '@testing-library/jest-dom/vitest';
import { MotionGlobalConfig } from 'framer-motion';

// Skip animations in unit tests so screens change instantly.
MotionGlobalConfig.skipAnimations = true;
