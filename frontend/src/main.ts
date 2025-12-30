import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
  
import('./app/services/ws.service').then(mod => {
  (window as any)['__ws'] = {
    connect: (url: string, token: string) => {
      (window as any)['__ws_instance_connect'] = { url, token };
    }
  };
  (window as any)['__ws_messages'] = () => null;
});
