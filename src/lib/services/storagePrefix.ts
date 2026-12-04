const PROJECT_PREFIX = 'adoptananimal_';
const ENV = import.meta.env.VITE_ENV ?? 'prod';

export const STORAGE_PREFIX =
	ENV === 'prod' ? PROJECT_PREFIX : `${PROJECT_PREFIX.slice(0, -1)}-${ENV}_`;
