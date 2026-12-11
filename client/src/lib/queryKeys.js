export const queryKeys = {
  auth: {
    all: ['auth'],
    me: () => ['auth', 'me'],
  },
  dashboard: {
    all: ['dashboard'],
    summary: (params = {}) => ['dashboard', 'summary', params],
  },
  services: {
    all: ['services'],
    lists: () => ['services', 'list'],
    list: (filters = {}) => ['services', 'list', filters],
    detail: (id) => ['services', 'detail', id],
  },
  deployments: {
    all: ['deployments'],
    lists: () => ['deployments', 'list'],
    list: (filters = {}) => ['deployments', 'list', filters],
    detail: (id) => ['deployments', 'detail', id],
  },
  incidents: {
    all: ['incidents'],
    lists: () => ['incidents', 'list'],
    list: (filters = {}) => ['incidents', 'list', filters],
    detail: (id) => ['incidents', 'detail', id],
    updates: (id) => ['incidents', 'updates', id],
  },
};
