import { Component, OnInit, SimpleChanges, ViewEncapsulation, ChangeDetectionStrategy, input, ChangeDetectorRef, inject } from '@angular/core';
import { EventRecord, CameraSettings, } from '../models';
import { EventListService, LoginService } from '../services';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDatepickerInputEvent, MatDatepickerInput, MatDatepickerToggle, MatDatepicker } from '@angular/material/datepicker';
import { MatFormField, MatInput, MatSuffix } from '@angular/material/input';
import { MatSelect, MatOption } from '@angular/material/select';
import { MatCard } from '@angular/material/card';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';
import { EventComponent } from './event.component';
import { MatMiniFabButton } from '@angular/material/button';

// <video> tag is shown only for Chrome/Firefox/Safari browsers. Not shown for IE.
// For Chrome browser only first 5 events are shown as <video>,
// the rest one are <image> (preventing too many active sockets issue).
@Component({
    selector: 'event-list',
    styles: [`
    .recordings-date-class {
        background: var(--app-surface-muted);
        border-radius: 100%;
    }
    .events-toolbar {
        margin: 10px 10px 12px;
        display: flex;
        flex-wrap: nowrap;
        align-items: center;
        gap: 12px;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
    }
    .events-filter {
        flex: 0 0 170px;
    }
    .events-date {
        flex: 0 0 180px;
    }
  `],
    encapsulation: ViewEncapsulation.None,
    template: `
  <div>
  
    <div class="events-toolbar">
      <ng-content></ng-content>
      <mat-form-field class="events-filter" subscriptSizing="dynamic">
        <mat-select multiple [value]="filtersSelected" [disabled]="type() === 'cloud'" (selectionChange)="onFiltersSelected($event.value)" (closed)="onFiltersClosed()" placeholder="All events">
          <mat-option [value]="FILTER_ALL">All events</mat-option>
          @if (type() !== 'smb') {
            <mat-option [value]="'pin'">📌 Pinned</mat-option>
          }
          <mat-option [value]="'motion'">🍃 Motion</mat-option>
          <mat-option [value]="'person'">🚶🏽 Person</mat-option>
          <mat-option [value]="'vehicle'">🚗 Vehicle</mat-option>
          <mat-option [value]="'pet'">🐕 Pet</mat-option>
          <mat-option [value]="'audio'">🔊 Audio</mat-option>
          <mat-option [value]="'face'">👨 Face</mat-option>
        </mat-select>
      </mat-form-field>
      <mat-form-field class="events-date" subscriptSizing="dynamic">
        <input matInput [max]="today" [matDatepicker]="picker" placeholder="Choose a date" (dateChange)="onDateChanged($event)">
        <mat-datepicker-toggle matSuffix [for]="picker"></mat-datepicker-toggle>
        <mat-datepicker [dateClass]="dateClass" #picker></mat-datepicker>
      </mat-form-field>
    </div>
  
    @if (!eventsLoaded) {
      <mat-card style="padding: 10px">
        Loading events...
      </mat-card>
    }
    @if (eventsLoaded) {
      <div>
        @if (pinnedEvents.length + events.length > 0) {
          <div>
            <p class="app-text-dark-secondary app-text-center" style="padding-top: 5px; padding-bottom: 5px">Tip: Hover over a thumbnail to preview the video.</p>
            <div
              infinite-scroll
              [infiniteScrollDistance]="2"
              [infiniteScrollThrottle]="100"
              (scrolled)="onScroll()">
              @for (event of pinnedEvents; track event; let i = $index) {
                <div style="margin-bottom:20px;">
                  <event
                    [number]="i"
                    [event]="event"
                    [cameraName]="getCameraName(event)"
                  [actionCommands]="isActionCommandsAvailable()"></event>
                </div>
              }
              @for (event of events; track event; let i = $index) {
                <div style="margin-bottom:20px;">
                  <event
                    [number]="pinnedEvents.length + i"
                    [event]="event"
                    [cameraName]="getCameraName(event)"
                  [actionCommands]="isActionCommandsAvailable()"></event>
                </div>
              }
              @if (isFabShown()) {
                <div style="position: fixed;right: 50px; bottom: 50px;">
                  <div animate.enter="app-fade-in">
                    <button mat-mini-fab color="accent" (click)="goTop()">
                      <span><i class="fas fa-angle-up"></i></span>
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        } @else {
          <mat-card class="app-text-center" style="padding: 20px">
            <p class="app-text-dark">{{errorMessage ?? 'No events found.'}}</p>
          </mat-card>
        }
      </div>
    }
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatFormField, MatInput, MatDatepickerInput, MatDatepickerToggle, MatSuffix, MatDatepicker, MatSelect, MatOption, MatCard, InfiniteScrollDirective, EventComponent, MatMiniFabButton]
})

export class EventListComponent implements OnInit {

    // Zoneless: async updates must mark the view for check
    private readonly changeDetectorRef = inject(ChangeDetectorRef);

    private EVENTS_TO_LOAD = 15;
    private PINNED_EVENTS_TO_LOAD = 100;

    // Pinned events shown first, followed by the rest of the events (without pinned ones)
    pinnedEvents: EventRecord[] = [];
    private pinnedVideos = new Set<string>();
    events: EventRecord[] = [];
    // Time of the last event returned by the server, used for paging
    private lastEventTime = -1;
    eventsLoaded = false;
    // autoplayOnHover = false;
    showFab = false;
    readonly FILTER_ALL = '';
    // Checked items of the filter menu. "All events" and event types are mutually exclusive.
    filtersSelected: string[] = [this.FILTER_ALL];
    // Comma separated filters of the shown list, e.g. 'person,vehicle'. Empty - all events.
    private filter = '';
    errorMessage: string | null = null;
    // Incremented when the list is reloaded. Late responses of the previous list are ignored.
    private listId = 0;

    constructor(
        private loginService: LoginService,
        private eventListService: EventListService) {
    }

    readonly cameraId = input<number>(undefined); // can be -1 for all cameras events
    readonly tag = input<string>(undefined);
    readonly cameras = input<CameraSettings[]>(undefined);
    readonly type = input<string>('local'); // 'local', 'smb' or 'cloud'

    // Camera name is shown for events of all cameras
    getCameraName(event: EventRecord): string | null {
        // All cameras: cameraId is undefined ("All cameras" option value -1 has no id) or -1
        const cameraId = this.cameraId();
        if ((cameraId != null && cameraId !== -1) || event.cameraId == null)
            return null;
        const camera = this.cameras()?.find(c => c.id === event.cameraId);
        return camera != null ? CameraSettings.getName(camera) : null;
    }

            today: Date = new Date(); // today
    private minus7days: Date = new Date(this.today.getTime() - 604800000 /*7 days*/);
            // minus6days: Date = new Date(this.today.getTime() - 518400000 /*6 days*/);

    dateClass = (d: Date) => {
        const date = d.getTime();
        const minus7daysMsec = this.minus7days.getTime();
        return (date <= this.today.getTime() && date >= minus7daysMsec) ? 'recordings-date-class' : undefined;
    }

    isFabShown() {
        return document.documentElement.scrollTop > document.documentElement.clientHeight;
    }

    onFiltersSelected(filters: string[]) {
        const types = filters.filter(f => f !== this.FILTER_ALL);
        const allChecked = filters.includes(this.FILTER_ALL) && !this.filtersSelected.includes(this.FILTER_ALL);
        // Always a new array, otherwise mat-select does not update checked items
        this.filtersSelected = allChecked || types.length === 0 ? [this.FILTER_ALL] : types;
    }

    // List is reloaded once, when all the filters are selected
    onFiltersClosed() {
        const filter = this.filtersSelected.join(',');
        if (filter === this.filter)
            return;
        console.log(`onFiltersClosed(filter=${filter})`);
        this.filter = filter;
        this.loadLastEvents();
    }

    ngOnInit() {
        // console.log('ngOnInit())');
        // this.loadLastEvents();
        //this.autoplayOnHover = this.platform.FIREFOX;
    }

    ngOnChanges(changes: SimpleChanges) {
        // console.log('EventListComponent::ngOnChanges()');
        // for (let propName in changes) {
        //     let chng = changes[propName];
        //     // console.log('ngOnChanges() cur: ' + chng.currentValue);
        // }
        this.filtersSelected = [this.FILTER_ALL];
        this.filter = '';
        this.loadLastEvents();
    }

    goTop() {
        console.log('goTop()');
        window.scrollTo({
            top: 0,
            left: 0,
            behavior: 'smooth'
        });
    }

    // Pinned events go first only in the default list: all events, latest first
    private isPinnedFirst(): boolean {
        return !this.filter && this.type() === 'local';
    }

    // Events can be pinned or deleted in local storage only
    isActionCommandsAvailable(): boolean {
        return this.loginService.login.isAdmin() && this.type() !== 'smb';
    }

    private clearEvents() {
        this.events = [];
        this.pinnedEvents = [];
        this.pinnedVideos.clear();
        this.lastEventTime = -1;
        this.errorMessage = null;
        this.listId++;
    }

    private loadPinnedEvents() {
        const listId = this.listId;
        this.eventListService.getEventList(
            this.loginService.server,
            this.loginService.login,
            this.cameraId(),
            -1,
            this.PINNED_EVENTS_TO_LOAD,
            this.type(),
            'pin',
            this.tag())
                .subscribe({
                    next: (events) => {
                        // Ignore a late response after the list was switched
                        if (listId !== this.listId)
                            return;
                        this.pinnedEvents = events ?? [];
                        this.pinnedVideos = new Set(this.pinnedEvents.map(e => e.video));
                        this.events = this.events.filter(e => !this.pinnedVideos.has(e.video));
                        this.changeDetectorRef.markForCheck();
                    },
                    error: (e) => console.error('Failed to load pinned events', e.message)
                });
    }

    private loadLastEvents() {
        // Clear events
        this.clearEvents();
        this.eventsLoaded = false;
        if (this.isPinnedFirst())
            this.loadPinnedEvents();
        // this.eventListService.getEventListByDate(
        //     this.loginService.server,
        //     this.loginService.login,
        //     this.cameraId,
        //     '2017-02-21T13:30:40+00:00',
        //     this.EVENTS_TO_LOAD)
        //         .then(events => { this.processEventList(events); });
        const listId = this.listId;
        this.eventListService.getEventList(
            this.loginService.server,
            this.loginService.login,
            this.cameraId(),
            -1,
            this.EVENTS_TO_LOAD,
            this.type(),
            this.filter,
            this.tag())
                .subscribe({
                    next: (events) => this.processEventList(events, listId),
                    error: (e) => this.processEventListError(e, listId)
                });
    }

    onScroll() {
        console.log('Loading more ' + this.EVENTS_TO_LOAD + ' events...');
        if (this.lastEventTime < 0)
            return;
        const listId = this.listId;
        this.eventListService.getEventList(
            this.loginService.server,
            this.loginService.login,
            this.cameraId(),
            this.lastEventTime,
            this.EVENTS_TO_LOAD,
            this.type(),
            this.filter,
            this.tag())
                .subscribe({
                    next: (events) => this.processEventList(events, listId),
                    error: (e) => this.processEventListError(e, listId)
                });
            // .then(events => { this.processEventList(events); },
            //       error => { this.processEventListError(error); });
    }

    private processEventListError(error: HttpErrorResponse, listId: number) {
        console.error('Error in getEventList()', error.message);
        if (listId !== this.listId) return;
        // Server sends text, e.g. "Error: Wrong username or password" for SMB
        this.errorMessage = typeof error.error === 'string' && error.error ? error.error : 'Failed to load events.';
        this.eventsLoaded = true;
        this.changeDetectorRef.markForCheck();
        // Token expired
        // if (error.status == 401 || error.status == 403)
        //     this.router.navigate(['/login']);
        //     this.errorMessage = error.message;
        // this.responseCode = -1;
    }

    processEventList(events: EventRecord[], listId: number) {
        if (listId !== this.listId) return;
        if (events) {
            // console.log('Events: ' + events.length);
            // var newEvents = [];
            // for (let event of events) {
            //     if (event.duration > this.MIN_DURATION_EVENT_MSEC) {
            //         newEvents.push(event);
            //     }
            // }
            // for (let event of newEvents) {
            //     this.events.push(event);
            // }
            // Concatinate arrays
            // for (let event of events) {
            //     this.events.push(event);
            // }
            if (events.length > 0)
                this.lastEventTime = events[events.length - 1].time;
            this.events = this.events.concat(events.filter(e => !this.pinnedVideos.has(e.video)));
            // console.log('Filtered events: ' + newEvents.length);
            console.log('Loaded ' + this.events.length + ' events' );
        } else {
            console.log('Events list is empty');
        }

        this.eventsLoaded = true;
        this.changeDetectorRef.markForCheck();
    }


    onDateChanged(event: MatDatepickerInputEvent<Date>) {
        console.log('Date selected "' + new Date(event.value).toISOString() + '"');
        this.eventsLoaded = false;

        // Today selected
        if (event.value == null) {
            this.loadLastEvents();

        // Custom date selected
        } else {
            // Clear events
            this.clearEvents();

            let selectedDate = new Date(event.value);
            // var tomorrow = new Date();
            selectedDate.setDate(selectedDate.getDate() + 1);
            const listId = this.listId;
            this.eventListService.getEventList(
                this.loginService.server,
                this.loginService.login,
                this.cameraId(),
                selectedDate.getTime(),
                this.EVENTS_TO_LOAD,
                this.type(),
                this.filter,
                this.tag())
                    .subscribe({
                        next: (events) => this.processEventList(events, listId),
                        error: (e) => this.processEventListError(e, listId)
                    });
        }
    }

}
