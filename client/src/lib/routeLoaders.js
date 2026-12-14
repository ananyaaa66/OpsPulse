import { lazy } from 'react';

function lazyNamedPage(loader, exportName) {
  return lazy(() => loader().then((mod) => ({ default: mod[exportName] })));
}

const loadLoginPage = () => import('../pages/LoginPage');
const loadRegisterPage = () => import('../pages/RegisterPage');
const loadDashboardPage = () => import('../pages/DashboardPage');
const loadServicesPage = () => import('../pages/ServicesPage');
const loadServiceDetailPage = () => import('../pages/ServiceDetailPage');
const loadDeploymentsPage = () => import('../pages/DeploymentsPage');
const loadDeploymentDetailPage = () => import('../pages/DeploymentDetailPage');
const loadIncidentsPage = () => import('../pages/IncidentsPage');
const loadIncidentDetailPage = () => import('../pages/IncidentDetailPage');
const loadNotFoundPage = () => import('../pages/NotFoundPage');

export const LoginPage = lazyNamedPage(loadLoginPage, 'LoginPage');
export const RegisterPage = lazyNamedPage(loadRegisterPage, 'RegisterPage');
export const DashboardPage = lazyNamedPage(loadDashboardPage, 'DashboardPage');
export const ServicesPage = lazyNamedPage(loadServicesPage, 'ServicesPage');
export const ServiceDetailPage = lazyNamedPage(loadServiceDetailPage, 'ServiceDetailPage');
export const DeploymentsPage = lazyNamedPage(loadDeploymentsPage, 'DeploymentsPage');
export const DeploymentDetailPage = lazyNamedPage(
  loadDeploymentDetailPage,
  'DeploymentDetailPage'
);
export const IncidentsPage = lazyNamedPage(loadIncidentsPage, 'IncidentsPage');
export const IncidentDetailPage = lazyNamedPage(loadIncidentDetailPage, 'IncidentDetailPage');
export const NotFoundPage = lazyNamedPage(loadNotFoundPage, 'NotFoundPage');

const ROUTE_PREFETCHERS = {
  '/': loadDashboardPage,
  '/services': loadServicesPage,
  '/deployments': loadDeploymentsPage,
  '/incidents': loadIncidentsPage,
};

export function prefetchRouteModules(path) {
  const loader = ROUTE_PREFETCHERS[path];
  if (loader) {
    void loader();
  }
}
