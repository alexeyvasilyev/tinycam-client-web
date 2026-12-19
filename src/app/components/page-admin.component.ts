import { Component, OnInit, ElementRef, ChangeDetectionStrategy, viewChild, ChangeDetectorRef, inject } from '@angular/core';
import { CamListService, GenericService, IpAddressesService, IpLocateService, LoginService, StatusService } from '../services';
import { BackgroundStats, BackgroundStatsSeries, CameraSettings, IpAddress, ServerResponse, Status } from '../models'
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import Utils from '../utils'
import StorageUtils from '../utils-storage';
import { ResizeObserver } from '@juggle/resize-observer';
import { AppTheme, ThemeService } from '../services/theme.service';
import { SmoothieChart, TimeSeries } from 'smoothie';
import { HeaderComponent } from './header.component';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatFormField, MatLabel } from '@angular/material/input';
import { MatSelect, MatOption } from '@angular/material/select';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle } from '@angular/material/dialog';

@Component({
    template: `
      <h2 mat-dialog-title>{{data.title}}</h2>
      <mat-dialog-content class="mat-typography">
        {{data.message}}
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button [mat-dialog-close]="false">Cancel</button>
        <button mat-raised-button color="warn" [mat-dialog-close]="true">{{data.confirmText}}</button>
      </mat-dialog-actions>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton]
})
class ConfirmActionDialogComponent {
    readonly data = inject<{ title: string; message: string; confirmText: string }>(MAT_DIALOG_DATA);
}

@Component({
    styles: [`
      .my-button {
        margin: 5px 6px;
        text-transform: uppercase;
        font-weight: normal;
      }
      mat-card {
        padding: 20px 40px;
        margin-top: 20px;
      }
      @media (max-width: 599px) {
        mat-card {
          padding: 16px;
        }
      }
      .admin-row {
        display: flex;
        flex-wrap: wrap;
        gap: 16px 24px;
        width: 100%;
      }
      .admin-left {
        flex: 3 1 220px;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      .admin-right {
        flex: 2 1 220px;
        max-width: 100%;
        min-width: 0;
      }
      .full-width {
        width: 100%;
      }
      .warning {
        color: var(--app-warning);
      }
      .ip-header {
        background-color: var(--app-surface-raised);
        color: var(--app-text);
        padding: 7px;
      }
      .ip-td {
        background-color: var(--app-surface-muted);
        padding: 7px;
      }
      .bg-stats-table {
        margin-top: 16px;
        border-collapse: collapse;
      }
      .bg-stats-table td {
        padding: 2px 12px 2px 0;
        vertical-align: top;
      }
      .bg-stats-label {
        white-space: nowrap;
        opacity: 0.8;
      }
      .bg-chart-title {
        margin-top: 16px;
        margin-bottom: 4px;
        font-size: 13px;
      }
      .bg-chart-svg {
        width: 100%;
        height: auto;
        max-height: 150px;
        display: block;
      }
      .bg-chart-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 16px;
        margin-top: 4px;
        font-size: 12px;
      }
      .bg-chart-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .bg-chart-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        display: inline-block;
      }
      .bg-cameras-section {
        margin-top: 20px;
      }
      .bg-camera-item {
        background-color: var(--mat-sys-surface-container-highest);
        border-radius: 8px;
        padding: 10px 14px;
        margin-top: 8px;
      }
      .bg-camera-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 10px;
      }
      .bg-camera-name {
        color: var(--app-text);
      }
      .bg-camera-chip {
        font-size: 11px;
        padding: 1px 7px;
        border-radius: 10px;
        color: #fff;
      }
      .bg-camera-details {
        margin-top: 8px;
        font-size: 13px;
        line-height: 1.45;
        white-space: pre-line;
      }
    `],
    template: `
      <header [selected]="3" [isAdmin]=true></header>
      <div #component class="app-container">
        <h2 style="font: var(--mat-sys-title-large); padding-top:20px">Admin information</h2>
      
        <mat-card>
          <mat-card-content>
            <div class="app-text-dark-hint">
              <table class="bg-stats-table" style="margin-top: 0;">
                <tr>
                  <td class="bg-stats-label">Memory:</td>
                  <td>Used: {{humanReadableByteCount(status.memoryUsed)}}, Free: {{humanReadableByteCount(status.memoryAvailable)}}</td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Processes:</td>
                  <td>{{getProcessesWithUsage()}}</td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Battery:</td>
                  <td>{{status.batteryLevel}}% ({{status.batteryStatus}})</td>
                </tr>
              </table>

              <div style="margin-top:15px">CPU usage: {{status.cpuUsagePercents}}%</div>
              <div><canvas #cpuUsageChart height="70"></canvas></div>

              <div style="margin-top:15px">CPU frequency: {{status.cpuFrequencyMhz}} MHz</div>
              <div><canvas #cpuFreqChart height="70"></canvas></div>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-content>
            <div class="mat-h3">Web server: Started</div>
            <div class="app-text-dark-hint" style="margin-top: 15px;">
              <table class="bg-stats-table" style="margin-top: 0;">
                <tr>
                  <td class="bg-stats-label">Live view connections:</td>
                  <td>{{status.liveConnections !== undefined ? status.liveConnections : '-'}}</td>
                </tr>
                @if (status.threadsRunnableUsed !== undefined) {
                  <tr animate.enter="app-fade-in">
                    <td class="bg-stats-label">Threads:</td>
                    <td>{{status.threadsRunnableUsed}}/{{status.threadsUsed}}</td>
                  </tr>
                }
                <tr>
                  <td class="bg-stats-label">Version:</td>
                  <td>{{this.server}}</td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Uptime:</td>
                  <td>{{formatBackgroundUptime(status.uptime)}}</td>
                </tr>
              </table>

              <div style="margin-top:15px">Network <span style="color:#EA4238">In</span>: {{humanReadableKBs(status.networkInBps)}}, <span style="color:#5DAEE4">Out</span>: {{humanReadableKBs(status.networkOutBps)}}</div>
              <div><canvas #networkChart height="70"></canvas></div>
            </div>
            <div style="margin-top: 15px;">
              <mat-form-field color="accent" style="width: 100%; max-width: 260px;" subscriptSizing="dynamic">
                <mat-label>Theme</mat-label>
                <mat-select [value]="themeService.theme" (selectionChange)="setTheme($event.value)">
                  <mat-option value="dark">Dark</mat-option>
                  <mat-option value="light">Light</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
            <mat-checkbox style="margin-top:12px; display:block;" [checked]="useMjpegLiveView" (change)="setUseMjpegLiveView($event.checked)">Use MJPEG codec for live view (compatibility)</mat-checkbox>
            <div style="margin-top: 15px;">
              <button class="my-button" mat-raised-button color="warn" (click)="confirmRestartWebServer()">{{status.rootAvailable ? 'Reboot device' : 'Restart web server'}}</button>
            </div>
          </mat-card-content>
        </mat-card>
      
        <mat-card>
          <mat-card-content>
            <div class="mat-h3">Background mode: {{status.backgroundMode === undefined ? '-' : (status.backgroundMode ? 'Started' : 'Stopped')}}</div>
            <button mat-raised-button color="primary" class="my-button" (click)="setBackgroundMode(true)" [disabled]="status.backgroundMode === undefined || status.backgroundMode">Start</button>
            <button mat-raised-button color="primary" class="my-button" (click)="setBackgroundMode(false)" [disabled]="status.backgroundMode === undefined || !status.backgroundMode">Stop</button>

            <table class="bg-stats-table app-text-dark-hint">
              <tr>
                <td class="bg-stats-label">Local storage free:</td>
                <td>{{humanReadableByteCount(status.spaceAvailable)}}</td>
              </tr>
              @if (status.backgroundStats; as bg) {
                <tr>
                  <td class="bg-stats-label">Uptime:</td>
                  <td>{{formatBackgroundUptime(bg.uptimeMs)}}</td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Recording:</td>
                  <td>{{formatRecordingSpeed(bg)}}</td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Recorded:</td>
                  <td>{{humanReadableByteCount(bg.recordedBytes)}}</td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Deleted:</td>
                  <td>{{humanReadableByteCount(bg.deletedBytes)}}</td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Current motion:</td>
                  <td>
                    @if (bg.motionCameras?.length) {
                      <span class="app-text-warning">{{bg.motionCameras.join(', ')}}</span>
                    } @else {
                      <span>None</span>
                    }
                  </td>
                </tr>
                <tr>
                  <td class="bg-stats-label">Last motion:</td>
                  <td>{{formatLastMotion(bg)}}</td>
                </tr>
              } @else {
                <tr>
                  <td class="bg-stats-label">Motion:</td>
                  <td><span class="app-text-warning">{{status.motionCameras}}</span></td>
                </tr>
              }
            </table>

            <div class="app-text-dark-hint" style="margin-top:15px">Network <span style="color:#EA4238">In</span>: {{humanReadableKBs(status.backgroundStats?.networkInBps ?? 0)}}</div>
            <div><canvas #bgNetworkChart height="70"></canvas></div>

            @if (bgRecordingsChart) {
              <div class="bg-chart-title app-text-dark-hint">Recordings (24h)</div>
              <svg class="bg-chart-svg" viewBox="0 0 640 130" preserveAspectRatio="xMidYMid meet">
                @for (g of bgRecordingsChart.yTicks; track g.y) {
                  <line x1="34" [attr.y1]="g.y" x2="632" [attr.y2]="g.y" stroke="var(--app-outline)" stroke-width="1" />
                  @if (g.label) {
                    <text x="30" [attr.y]="g.y + 3" text-anchor="end" font-size="10" fill="var(--app-text)" opacity="0.7">{{g.label}}</text>
                  }
                }
                @for (x of bgRecordingsChart.xTicks; track x.x) {
                  <text [attr.x]="x.x" y="122" text-anchor="middle" font-size="10" fill="var(--app-text)" opacity="0.7">{{x.label}}</text>
                }
                @for (seg of bgRecordingsChart.segments; track $index) {
                  <rect [attr.x]="seg.x" [attr.y]="seg.y" [attr.width]="seg.width" [attr.height]="seg.height" [attr.fill]="seg.color" rx="1" />
                }
                @for (col of bgRecordingsChart.tooltips; track col.x) {
                  <rect [attr.x]="col.x" y="8" [attr.width]="col.width" height="100" fill="transparent">
                    <title>{{col.text}}</title>
                  </rect>
                }
              </svg>
              @if (bgRecordingsChart.legend.length) {
                <div class="bg-chart-legend app-text-dark-hint">
                  @for (item of bgRecordingsChart.legend; track item.cameraId) {
                    <span class="bg-chart-legend-item"><span class="bg-chart-dot" [style.background-color]="item.color"></span>{{item.name}}</span>
                  }
                </div>
              }
            }

            @if (bgEventsChart) {
              <div class="bg-chart-title app-text-dark-hint">Events (24h)</div>
              <svg class="bg-chart-svg" viewBox="0 0 640 130" preserveAspectRatio="xMidYMid meet">
                @for (g of bgEventsChart.yTicks; track g.y) {
                  <line x1="34" [attr.y1]="g.y" x2="632" [attr.y2]="g.y" stroke="var(--app-outline)" stroke-width="1" />
                  @if (g.label) {
                    <text x="30" [attr.y]="g.y + 3" text-anchor="end" font-size="10" fill="var(--app-text)" opacity="0.7">{{g.label}}</text>
                  }
                }
                @for (x of bgEventsChart.xTicks; track x.x) {
                  <text [attr.x]="x.x" y="122" text-anchor="middle" font-size="10" fill="var(--app-text)" opacity="0.7">{{x.label}}</text>
                }
                @for (seg of bgEventsChart.segments; track $index) {
                  <rect [attr.x]="seg.x" [attr.y]="seg.y" [attr.width]="seg.width" [attr.height]="seg.height" [attr.fill]="seg.color" rx="1" />
                }
                @for (col of bgEventsChart.tooltips; track col.x) {
                  <rect [attr.x]="col.x" y="8" [attr.width]="col.width" height="100" fill="transparent">
                    <title>{{col.text}}</title>
                  </rect>
                }
              </svg>
              @if (bgEventsChart.legend.length) {
                <div class="bg-chart-legend app-text-dark-hint">
                  @for (item of bgEventsChart.legend; track item.cameraId) {
                    <span class="bg-chart-legend-item"><span class="bg-chart-dot" [style.background-color]="item.color"></span>{{item.name}}</span>
                  }
                </div>
              }
            }

            @if (status.backgroundStats?.cameras?.length) {
              <div class="bg-cameras-section app-text-dark-hint">
                <div class="bg-chart-title">Cameras ({{status.backgroundStats.cameras.length}})</div>
                @for (cam of status.backgroundStats.cameras; track cam.id) {
                  <div class="bg-camera-item">
                    <div class="bg-camera-header">
                      <span class="bg-camera-name">{{cam.name}}</span>
                      @for (tag of cam.tags; track tag) {
                        <span class="bg-camera-chip" [style.background-color]="getTagColor(tag)">{{tag}}</span>
                      }
                    </div>
                    @if (cam.details?.length) {
                      <div class="bg-camera-details">{{cam.details.join('\n')}}</div>
                    }
                  </div>
                }
              </div>
            }
          </mat-card-content>
        </mat-card>

        <mat-card>
          <mat-card-content>
            <div>
              <mat-form-field color="accent" style="padding-top:10px; width: 100%; max-width: 260px;">
                <mat-label>Stream profile</mat-label>
                <mat-select [(value)]="status.streamProfile" (selectionChange)="sendHttpGetRequest('/param.cgi?action=update&root.StreamProfile=' + ($event.value==0 ? 'main' : ($event.value==1 ? 'sub' : 'auto')))">
                  <mat-option [value]="0">Main</mat-option>
                  <mat-option [value]="1">Sub</mat-option>
                  <mat-option [value]="2">Auto</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
            <div>
              <mat-form-field color="accent" style="padding-top:10px; width: 100%; max-width: 260px;">
                <mat-label>Power safe mode</mat-label>
                <mat-select [(value)]="status.powerSafeMode" (selectionChange)="sendHttpGetRequest('/param.cgi?action=update&root.PowerSafeMode=' + ($event.value ? 'on' : 'off'))">
                  <mat-option [value]="true">On</mat-option>
                  <mat-option [value]="false">Off</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
            @if (status.powerSafeMode !== undefined && status.powerSafeMode) {
              <div animate.enter="app-fade-in" class="app-text-warning" style="padding-bottom:10px">Power safe mode is ON. Only keyframes are decoded (jerky live view).</div>
            }
            <div>
              <mat-form-field color="accent" style="padding-top:10px; width: 100%; max-width: 260px;">
                <mat-label>Notifications</mat-label>
                <mat-select [(value)]="status.notifications" (selectionChange)="sendHttpGetRequest('/param.cgi?action=update&root.Notifications=' + ($event.value ? 'on' : 'off'))">
                  <mat-option [value]="true">On</mat-option>
                  <mat-option [value]="false">Off</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
            @if (status.notifications !== undefined && !status.notifications) {
              <div animate.enter="app-fade-in" class="app-text-warning">Notifications are OFF. The following features disabled:<br/>
                - Sound on motion<br/>
                - Vibration on motion<br/>
                - System notification on motion<br/>
                - Email on motion<br/>
                - Telegram on motion<br/>
                - Zoom and track on motion (live view)<br/>
                - Wake up on motion (background mode)<br/>
                - Webhook on motion<br/>
                - Record to local storage on motion<br/>
                - Record to cloud on motion<br/>
                - Record to FTP on motion<br/>
              - Record to Telegram on motion</div>
            }
            <div class="app-text-dark-hint" style="margin-top: 30px;">Valid only for web server and live view</div>
          </mat-card-content>
        </mat-card>
      
        <mat-card>
          <mat-card-content>
            <div>
              <div><a class="my-button" mat-raised-button href="{{getAppLogsUrl()}}">App logs</a>
              <a class="my-button" mat-raised-button href="{{getAccessLogsUrl()}}">Web server logs</a>
              <a class="my-button" mat-raised-button href="{{getWatchdogLogsUrl()}}">Watchdog logs</a>
              <a class="my-button" mat-raised-button href="{{getEventLogsUrl()}}">Event logs</a>
              <a class="my-button" mat-raised-button href="{{getCrashLogsUrl()}}">Crash logs</a></div>
              <div style="margin-top: 20px"><button class="my-button" mat-raised-button color="warn" (click)="confirmClearAppLogs()">Clear app logs</button>
              <button class="my-button" mat-raised-button color="warn" (click)="confirmClearAllLogs()">Clear all logs</button></div>
            </div>
            <div class="mat-h3" style="margin-top: 25px;">Access logs</div>
            <table class="app-text-dark-hint" style="width: 100%">
              <tr>
                <td class="ip-header">IP</td>
                <td class="ip-header">Time</td>
                <td class="ip-header">Country/City</td>
                <td class="ip-header">User</td>
              </tr>
              @for (ipAddress of ipAddresses; track ipAddress) {
                <tr>
                  <td class="ip-td">{{ipAddress.ip}}</td>
                  <td class="ip-td">{{getLocalDateTimeFormatted(ipAddress.time)}}</td>
                  <td class="ip-td">@if (ipAddress.country != null) {
                    <div><a href="https://www.google.com/maps/search/{{ipAddress.latitude}}%2C{{ipAddress.longitude}}" target="_blank">{{ipAddress.country}}/{{ipAddress.city}}</a></div>
                  }</td>
                  <td class="ip-td">{{ipAddress.user}}</td>
                </tr>
              }
            </table>
          </mat-card-content>
        </mat-card>
      
        <div style="padding:30px 0px;">
          <div class="mat-small app-text-right">tinyCam Monitor web client is <a href="https://github.com/alexeyvasilyev/tinycam-client-web">open sourced</a> under Apache License 2.0</div>
          <div class="mat-small app-text-right">tinyCam Monitor web server <a href="https://github.com/alexeyvasilyev/tinycam-api">API</a></div>
        </div>
      </div>
      `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [HeaderComponent, MatCard, MatCardContent, MatFormField, MatLabel, MatSelect, MatOption, MatCheckbox, MatButton]
})

export class PageAdminComponent implements OnInit {

    // Zoneless: async updates must mark the view for check
    private readonly changeDetectorRef = inject(ChangeDetectorRef);
    private readonly camListService = inject(CamListService);
    private readonly dialog = inject(MatDialog);

    readonly componentEl = viewChild<ElementRef>('component');
    readonly bgNetworkChartEl = viewChild<ElementRef>('bgNetworkChart');
    readonly networkChartEl = viewChild<ElementRef>('networkChart');
    readonly cpuUsageChartEl = viewChild<ElementRef>('cpuUsageChart');
    readonly cpuFreqChartEl = viewChild<ElementRef>('cpuFreqChart');

    status: Status = new Status();
    server: string = '';
    ipAddresses: IpAddress[];
    bgRecordingsChart: StackedBarChartView | null = null;
    bgEventsChart: StackedBarChartView | null = null;
    private tagColors = new Map<string, string>();
    private timerSubscription;
    private bgNetworkChart: SmoothieChart = null;
    private networkChart: SmoothieChart = null;
    private cpuUsageChart: SmoothieChart = null;
    private cpuFreqChart: SmoothieChart = null;
    private bgNetworkInSeries = new TimeSeries();
    private networkInSeries = new TimeSeries();
    private networkOutSeries = new TimeSeries();
    private cpuUsageSeries = new TimeSeries();
    private cpuFreqSeries = new TimeSeries();

    constructor(
        public loginService: LoginService,
        public themeService: ThemeService,
        private genericService: GenericService,
        private statusService: StatusService,
        private ipaddressesService: IpAddressesService,
        private ipLocateService: IpLocateService) {
    }

    humanReadableByteCount(bytes: number): string {
        return bytes !== undefined ? Utils.humanReadableByteCount(bytes) : '-';
    }

    humanReadableTime(msec: number): string {
        return msec !== undefined ? Utils.humanReadableTime(msec) : '-';
    }

    formatBackgroundUptime(msec: number): string {
        if (msec === undefined || msec < 0) return '-';
        const totalSec = Math.floor(msec / 1000);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const min = Math.floor((totalSec % 3600) / 60);
        const sec = totalSec % 60;
        if (days > 0) return `${days} day ${hours} hour ${min} min ${sec} sec`;
        if (hours > 0) return `${hours} hour ${min} min ${sec} sec`;
        return `${min} min ${sec} sec`;
    }

    formatRecordingSpeed(bg: BackgroundStats): string {
        if (bg.stopped) return '-';
        const fps = bg.recordingFps >= 10 || bg.recordingFps === 0
            ? Math.round(bg.recordingFps).toString()
            : bg.recordingFps.toFixed(1);
        const kbs = Math.floor((bg.recordingBytesPerSec || 0) / 1024);
        return `${fps} fps, ${kbs} KB/s`;
    }

    formatLastMotion(bg: BackgroundStats): string {
        if (!bg.lastMotionCamera || !bg.lastMotionMs) return 'None';
        const time = new Date(bg.lastMotionMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        return `${bg.lastMotionCamera} (${time})`;
    }

    humanReadableKBs(bytesPerSec: number): string {
        return bytesPerSec !== undefined ? Math.round(bytesPerSec / 1024) + ' KB/s' : '-';
    }

    getLocalDateTimeFormatted(msec: number): string {
        return new Date(msec).toLocaleString();
    }

    updateIpLocate(ipAddress: IpAddress) {
        this.ipLocateService
            .getLookup(ipAddress.ip)
            .subscribe({
                next: (data) => {
                    ipAddress.city = data.city;
                    ipAddress.country = data.country;
                    ipAddress.latitude = data.latitude;
                    ipAddress.longitude = data.longitude;
                    this.changeDetectorRef.markForCheck();
                }
            });
            // .then(data => { 
            //     ipAddress.city = data.city;
            //     ipAddress.country = data.country;
            //     ipAddress.latitude = data.latitude;
            //     ipAddress.longitude = data.longitude;
            // });
    }

    ngOnInit() {
        const ro = new ResizeObserver((entries, observer) => {
            this.resizeCanvas();
        });
        ro.observe(this.componentEl().nativeElement);

        this.startUpdateTimer(100);
        this.initCharts();
        this.updateIpAddresses();
        this.loadTagColors();
    }

    private loadTagColors() {
        this.camListService
            .getCamList(this.loginService.server, this.loginService.login)
            .subscribe({
                next: (cameras) => {
                    this.tagColors.clear();
                    for (const t of CameraSettings.getTags(cameras)) {
                        this.tagColors.set(t.name, t.color);
                    }
                    this.changeDetectorRef.markForCheck();
                }
            });
    }

    getTagColor(tag: string): string {
        const cached = this.tagColors.get(tag);
        if (cached) return cached;
        const fallbackTags: string[] = [];
        for (const cam of this.status.backgroundStats?.cameras || []) {
            for (const t of cam.tags || []) {
                if (!fallbackTags.includes(t)) fallbackTags.push(t);
            }
        }
        const idx = fallbackTags.indexOf(tag);
        const colors = CameraSettings.TAG_COLORS;
        return idx >= 0 ? colors[Math.min(idx + 1, colors.length - 1)] : colors[0];
    }

    ngOnDestroy() {
        this.stopUpdateTimer();
    }

    private updateIpAddresses() {
        this.ipaddressesService
            .getIpAddresses(this.loginService.server, this.loginService.login)
            .subscribe({
                next: (ipAddresses) => {
                    this.ipAddresses = ipAddresses;
                    this.changeDetectorRef.markForCheck();
                    for (let ipAddress of this.ipAddresses) {
                        this.updateIpLocate(ipAddress);
                    }
                }
            });
            // .then(ipAddresses => { 
            //     this.ipAddresses = ipAddresses;
            //     for (let ipAddress of this.ipAddresses) {
            //         this.updateIpLocate(ipAddress);
            //     }
            // });
    }

    getProcessesWithUsage(): string {
        if (this.status.processes !== undefined) {
            let processText = '';
            for (let process of this.status.processes) {
                processText += `${process.name} (${Math.floor(process.memoryUsed / 1048576)} MB), `;
            }
            if (this.status.processes.length > 1)
                processText = processText.substr(0, processText.length - 2);
            return processText;
        }
        return '-';
    }

    private fitToContainerWidth(element) {
        element.style.width = '100%';
        element.width = element.offsetWidth;
    }

    private initCharts() {
        this.bgNetworkChart = new SmoothieChart({millisPerPixel:100, grid:{fillStyle:'#EEEEEE', verticalSections:5, strokeStyle:'#E0E0E0'}, labels:{fillStyle:'#000000', precision:0}, minValue:0});
        this.bgNetworkChart.addTimeSeries(this.bgNetworkInSeries, {lineWidth:2, strokeStyle:'#EA4238', fillStyle:'rgba(234,66,56,0.40)'});
        this.bgNetworkChart.streamTo(this.bgNetworkChartEl().nativeElement, 3000);

        this.networkChart = new SmoothieChart({millisPerPixel:100, grid:{fillStyle:'#EEEEEE', verticalSections:5, strokeStyle:'#E0E0E0'}, labels:{fillStyle:'#000000', precision:0}, minValue:0});
        this.networkChart.addTimeSeries(this.networkOutSeries, {lineWidth:2, strokeStyle:'#5DAEE4', fillStyle:'rgba(93,174,228,0.40)'});
        this.networkChart.addTimeSeries(this.networkInSeries, {lineWidth:2, strokeStyle:'#EA4238', fillStyle:'rgba(234,66,56,0.40)'});
        this.networkChart.streamTo(this.networkChartEl().nativeElement, 3000);

        this.cpuUsageChart = new SmoothieChart({millisPerPixel:100, grid:{fillStyle:'#EEEEEE', verticalSections:5, strokeStyle:'#E0E0E0'}, labels:{fillStyle:'#000000', precision:0}, minValue:0});
        this.cpuUsageChart.addTimeSeries(this.cpuUsageSeries, {lineWidth:2, strokeStyle:'#F57C00', fillStyle:'rgba(245,124,0,0.60)'});
        this.cpuUsageChart.streamTo(this.cpuUsageChartEl().nativeElement, 3000);

        this.cpuFreqChart = new SmoothieChart({millisPerPixel:100, grid:{fillStyle:'#EEEEEE', verticalSections:5, strokeStyle:'#E0E0E0'}, labels:{fillStyle:'#000000', precision:0}, minValue:0});
        this.cpuFreqChart.addTimeSeries(this.cpuFreqSeries, {lineWidth:2, strokeStyle:'#8BC34A', fillStyle:'rgba(139,195,74,0.60)'});
        this.cpuFreqChart.streamTo(this.cpuFreqChartEl().nativeElement, 3000);
        this.updateChartTheme();
    }

    useMjpegLiveView = StorageUtils.getUseMjpegLiveView();

    setUseMjpegLiveView(useMjpeg: boolean) {
        this.useMjpegLiveView = useMjpeg;
        StorageUtils.setUseMjpegLiveView(useMjpeg);
    }

    setTheme(theme: AppTheme) {
        this.themeService.setTheme(theme);
        this.updateChartTheme();
    }

    private updateChartTheme() {
        const colors = getComputedStyle(this.componentEl().nativeElement);
        for (const chart of [this.bgNetworkChart, this.networkChart, this.cpuUsageChart, this.cpuFreqChart]) {
            if (!chart) continue;
            chart.options.grid.fillStyle = colors.getPropertyValue('--app-surface-muted').trim();
            chart.options.grid.strokeStyle = colors.getPropertyValue('--app-outline').trim();
            chart.options.labels.fillStyle = colors.getPropertyValue('--app-text').trim();
        }
    }

    private resizeCanvas() {
        this.fitToContainerWidth(this.bgNetworkChartEl().nativeElement);
        this.fitToContainerWidth(this.networkChartEl().nativeElement);
        this.fitToContainerWidth(this.cpuUsageChartEl().nativeElement);
        this.fitToContainerWidth(this.cpuFreqChartEl().nativeElement);
    }

    setBackgroundMode(start: boolean) {
        const value = start ? 'on' : 'off';
        this.sendHttpGetRequest(`/param.cgi?action=update&root.BackgroundMode=${value}`);
        this.status.backgroundMode = start;
    }

    processStatus(status: Status, headers: HttpHeaders) {
        this.status = status;
        this.server = headers.get('Server');
        this.updateBackgroundCharts(status.backgroundStats);
        this.changeDetectorRef.markForCheck();

        const currentTime = new Date().getTime();
        this.bgNetworkInSeries.append(currentTime, Math.round((status.backgroundStats?.networkInBps ?? 0) / 1024));
        this.networkInSeries.append(currentTime, Math.round(status.networkInBps / 1024));
        this.networkOutSeries.append(currentTime, Math.round(status.networkOutBps / 1024));
        this.cpuUsageSeries.append(currentTime, status.cpuUsagePercents);
        this.cpuFreqSeries.append(currentTime, status.cpuFrequencyMhz);

        // this.backgroundMode = status.backgroundMode;
        // this.streamProfile = status.streamProfile;
        // this.powerSafeMode = status.powerSafeMode;
        // this.notifications = status.notifications;
        if (this.timerSubscription)
            this.startUpdateTimer(3000);
    }

    processStatusError(error: HttpErrorResponse) {
        if (this.timerSubscription)
            this.startUpdateTimer(10000);
    }

    sendHttpGetRequest(request: string) {
        this.genericService.getRequest(this.loginService.server, this.loginService.login, request).subscribe();
    }

    getAppLogsUrl(): string {
        return `${this.loginService.server.url}/axis-cgi/admin/applog.cgi?token=${this.loginService.login.token}`;
    }

    getAccessLogsUrl(): string {
      return `${this.loginService.server.url}/axis-cgi/admin/accesslog.cgi?token=${this.loginService.login.token}`;
    }

    getEventLogsUrl(): string {
      return `${this.loginService.server.url}/axis-cgi/admin/eventlog.cgi?token=${this.loginService.login.token}`;
    }

    getWatchdogLogsUrl(): string {
      return `${this.loginService.server.url}/axis-cgi/admin/watchdoglog.cgi?token=${this.loginService.login.token}`;
    }

    getCrashLogsUrl(): string {
      return `${this.loginService.server.url}/axis-cgi/admin/crashlog.cgi?token=${this.loginService.login.token}`;
    }

    clearAppLogs(): string {
      return `${this.loginService.server.url}/axis-cgi/admin/clearapplog.cgi?token=${this.loginService.login.token}`;
    }

    clearAllLogs(): string {
      return `${this.loginService.server.url}/axis-cgi/admin/clearalllog.cgi?token=${this.loginService.login.token}`;
    }

    getRestartWebServerUrl(): string {
      return `${this.loginService.server.url}/axis-cgi/admin/restart.cgi?token=${this.loginService.login.token}`;
    }

    confirmRestartWebServer() {
      const reboot = !!this.status.rootAvailable;
      this.confirmAndNavigate(
        reboot ? 'Reboot device' : 'Restart web server',
        reboot ? 'Are you sure you want to reboot the device?' : 'Are you sure you want to restart the web server?',
        reboot ? 'Reboot' : 'Restart',
        this.getRestartWebServerUrl()
      );
    }

    confirmClearAppLogs() {
      this.confirmAndNavigate(
        'Clear app logs',
        'Are you sure you want to clear app logs?',
        'Clear',
        this.clearAppLogs()
      );
    }

    confirmClearAllLogs() {
      this.confirmAndNavigate(
        'Clear all logs',
        'Are you sure you want to clear all logs?',
        'Clear',
        this.clearAllLogs()
      );
    }

    private confirmAndNavigate(title: string, message: string, confirmText: string, url: string) {
      const dialogRef = this.dialog.open(ConfirmActionDialogComponent, {
        data: { title, message, confirmText }
      });
      dialogRef.afterClosed().subscribe(confirmed => {
        if (confirmed) {
          window.location.href = url;
        }
      });
    }

    private startUpdateTimer(timeout: number) {
        console.log(`startUpdateTimer(timeout=${timeout})`);
        if (this.timerSubscription)
            clearTimeout(this.timerSubscription);
        this.timerSubscription = setTimeout(() => {
            this.statusService
                .getStatusGlobal(this.loginService.server, this.loginService.login)
                .subscribe(resp => {
//                if (resp.ok)
                    this.processStatus((resp.body as ServerResponse).data as Status, resp.headers);
                })
                // .then(
                //   status => { this.processStatus(status); },
                //   error => { this.processStatusError(error); });
        }, timeout);
  }

  private stopUpdateTimer() {
      console.log("stopUpdateTimer()");
      if (this.timerSubscription)
          clearTimeout(this.timerSubscription);
      this.timerSubscription = null;
  }

  private updateBackgroundCharts(bg?: BackgroundStats) {
      if (!bg || !bg.buckets || !bg.bucketMs) {
          this.bgRecordingsChart = null;
          this.bgEventsChart = null;
          return;
      }
      // Keep consistent colors per camera across both charts
      const palette = ['#1E88E5', '#43A047', '#FB8C00', '#8E24AA', '#E53935', '#00ACC1', '#FDD835', '#6D4C41', '#D81B60'];
      const colorByCamera = new Map<number, string>();
      const register = (series: BackgroundStatsSeries[] | undefined) => {
          for (const s of series || []) {
              if (!colorByCamera.has(s.cameraId)) {
                  colorByCamera.set(s.cameraId, palette[colorByCamera.size % palette.length]);
              }
          }
      };
      register(bg.recordings);
      register(bg.events);

      this.bgRecordingsChart = this.buildStackedBarChart(bg.recordings || [], bg.windowStartMs, bg.bucketMs, bg.buckets, colorByCamera);
      this.bgEventsChart = this.buildStackedBarChart(bg.events || [], bg.windowStartMs, bg.bucketMs, bg.buckets, colorByCamera);
  }

  private buildStackedBarChart(
      series: BackgroundStatsSeries[],
      windowStartMs: number,
      bucketMs: number,
      buckets: number,
      colorByCamera: Map<number, string>
  ): StackedBarChartView {
      const padLeft = 34;
      const padTop = 8;
      const plotW = 598;
      const plotH = 100;
      const colW = plotW / buckets;
      const barW = Math.max(1.5, colW * 0.72);
      const barOffset = (colW - barW) / 2;

      let maxTotal = 0;
      for (let i = 0; i < buckets; i++) {
          let total = 0;
          for (const s of series) total += s.counts[i] || 0;
          if (total > maxTotal) maxTotal = total;
      }
      const yStep = Math.max(1, Math.ceil(maxTotal / 3));
      const yMax = yStep * 3;

      const yTicks = [0, 1, 2, 3].map(step => ({
          y: padTop + plotH - (step / 3) * plotH,
          label: step === 0 ? '' : String(step * yStep)
      }));

      const bucketsPerHour = Math.max(1, Math.round(3600000 / bucketMs));
      const xStep = bucketsPerHour * 3;
      const xTicks: { x: number; label: string }[] = [];
      for (let i = 0; i < buckets; i += xStep) {
          const d = new Date(windowStartMs + i * bucketMs);
          const label = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          xTicks.push({ x: padLeft + (i + 0.5) * colW, label });
      }

      const segments: { x: number; y: number; width: number; height: number; color: string }[] = [];
      const tooltips: { x: number; width: number; text: string }[] = [];
      const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      for (let i = 0; i < buckets; i++) {
          let acc = 0;
          const details: string[] = [];
          for (const s of series) {
              const c = s.counts[i] || 0;
              if (c <= 0) continue;
              const h = (c / yMax) * plotH;
              const y = padTop + plotH - ((acc + c) / yMax) * plotH;
              segments.push({
                  x: padLeft + i * colW + barOffset,
                  y,
                  width: barW,
                  height: h,
                  color: colorByCamera.get(s.cameraId) || '#1E88E5'
              });
              acc += c;
              details.push(`${s.name}: ${c}`);
          }
          if (acc > 0) {
              const fromMs = windowStartMs + i * bucketMs;
              const range = `${fmtTime(fromMs)} – ${fmtTime(fromMs + bucketMs)}`;
              const summary = details.length === 1 ? details[0] : `${acc} (${details.join(', ')})`;
              tooltips.push({
                  x: padLeft + i * colW,
                  width: colW,
                  text: `${range}\n${summary}`
              });
          }
      }

      const legend = series.map(s => ({
          cameraId: s.cameraId,
          name: s.name,
          color: colorByCamera.get(s.cameraId) || '#1E88E5'
      }));

      return { yTicks, xTicks, segments, tooltips, legend };
  }

}

interface StackedBarChartView {
    yTicks: { y: number; label: string }[];
    xTicks: { x: number; label: string }[];
    segments: { x: number; y: number; width: number; height: number; color: string }[];
    tooltips: { x: number; width: number; text: string }[];
    legend: { cameraId: number; name: string; color: string }[];
}
