import { Component } from '@angular/core';
import { CaptchaWidget } from './captcha/captcha-widget';

@Component({
  selector: 'app-root',
  imports: [CaptchaWidget],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
