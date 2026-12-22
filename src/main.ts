import { start } from './host/host.ts';
import { HtmlRenderer } from './ui/html/html-renderer.ts';

start(document.getElementById('app')!, new HtmlRenderer());
