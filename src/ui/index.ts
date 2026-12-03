/**
 * @module ui
 * Public entry point for the NextMove presentation layer: screen dispatcher,
 * shell, declarative action binding, focus management and view-model types.
 */
import { renderDiscover } from './views/discover';
import { renderLanding } from './views/landing';
import { renderOpportunities } from './views/opportunities';
import { renderPolish } from './views/polish';
import { renderProfile } from './views/profile';
import { renderProjects } from './views/projects';
import { renderSkillGap } from './views/skill-gap';
import { renderWeek } from './views/week';
import type { ScreenVM } from './types';

/** Dispatches a typed `ScreenVM` to its pure screen renderer. */
export function renderScreen(screen: ScreenVM): HTMLElement {
  switch (screen.step) {
    case 'landing':
      return renderLanding(screen.vm);
    case 'profile':
      return renderProfile(screen.vm);
    case 'discover':
      return renderDiscover(screen.vm);
    case 'gap':
      return renderSkillGap(screen.vm);
    case 'projects':
      return renderProjects(screen.vm);
    case 'opportunities':
      return renderOpportunities(screen.vm);
    case 'polish':
      return renderPolish(screen.vm);
    case 'week':
      return renderWeek(screen.vm);
  }
}

export { bindActions } from './actions';
export type {
  ActionHandler,
  AssessmentSubmitPayload,
  CheckInSubmitPayload,
  ProfileSubmitPayload,
  UiAction,
} from './actions';
export { focusStepHeading, mount } from './dom';
export { renderShell } from './shell';
export {
  renderLanding,
  renderProfile,
  renderDiscover,
  renderSkillGap,
  renderProjects,
  renderOpportunities,
  renderPolish,
  renderWeek,
};
export type * from './types';
