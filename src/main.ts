/**
 * @module main
 * Browser entry point for NextMove. Imports the design system stylesheet once
 * and mounts the interactive application controller into `#app`.
 */
import './styles/index.css';
import { mountApp } from './app/controller';

const root = document.getElementById('app');
if (root) {
  mountApp(root);
}
