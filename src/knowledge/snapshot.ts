import experience from '../../knowledge/experience.json' with { type: 'json' };
import education from '../../knowledge/education.json' with { type: 'json' };
import certifications from '../../knowledge/certifications.json' with { type: 'json' };
import projects from '../../knowledge/projects.json' with { type: 'json' };
import publications from '../../knowledge/publications.json' with { type: 'json' };

// Server-only. Review state is enforced again by the shared reader.
export const snapshot = [experience, education, certifications, projects, publications];
