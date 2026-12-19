import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CameraSettings } from '../models';
import { CamListService, LoginService } from '../services';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import StorageUtils from '../utils-storage';

@Component({
    template: ``,
    changeDetection: ChangeDetectionStrategy.Eager
})

export class CamListSelectionComponent implements OnInit {

    // Zoneless: async updates must mark the view for check
    protected readonly changeDetectorRef = inject(ChangeDetectorRef);


    cameras: CameraSettings[] = null;
    tags: { name: string, count: number, color: string }[] = [];
    cameraSelected: CameraSettings | number | string = null; // CameraSettings, tag name, or -1 (All cameras)
    allCamerasSupport: boolean = false;
    typeSelected: string = 'local'; // 'local', 'smb' or 'cloud'
    errorMessage: string = null;

    constructor(
        protected router: Router,
        protected loginService: LoginService,
        protected camListService: CamListService) {
    }

    ngOnInit() {
        // console.log('ngOnInit()');
        this.camListService.getCamList(this.loginService.server, this.loginService.login)
            .subscribe({
                next: (data) => {
                    this.processCamList(data);
                    this.changeDetectorRef.markForCheck();
                },
                error: (e) => {
                    this.processCamListError(e);
                    this.changeDetectorRef.markForCheck();
                }
            })
    }

    ngOnDestroy() {
    }

    onSelected(camera: CameraSettings | number | string): void {
        console.log(`Selected camera: '${camera instanceof CameraSettings ? camera.name : camera}'`);
        // SMB has recordings of all cameras, cloud depends on camera
        if (this.typeSelected === 'cloud')
            this.typeSelected = 'local';
        if (typeof camera === 'string')
            StorageUtils.setLastTagSelected(camera);
        else
            StorageUtils.setLastCameraSelected(camera instanceof Object ? camera.id : camera);
    }

    // Cloud is per camera and not remembered
    onTypeSelected(type: string): void {
        StorageUtils.setLastTypeSelected(type);
    }

    get selectedCameraId(): number | undefined {
        return this.cameraSelected instanceof Object ? this.cameraSelected.id : undefined;
    }

    get selectedTag(): string | undefined {
        return typeof this.cameraSelected === 'string' ? this.cameraSelected : undefined;
    }

    get selectedTagItem(): { name: string, count: number, color: string } | undefined {
        const tag = this.selectedTag;
        return tag != null ? this.tags.find(t => t.name === tag) : undefined;
    }

    get selectedCameraName(): string {
        if (this.cameraSelected === -1) return 'All cameras';
        if (this.cameraSelected instanceof Object) return this.getCameraName(this.cameraSelected);
        return '';
    }

    get selectedCameraCloudAccess(): boolean {
        return this.cameraSelected instanceof Object && !!this.cameraSelected.cloudAccess;
    }

    get smbAccess(): boolean {
        return !!this.cameras?.some(camera => camera.smbAccess);
    }

    processCamListError(error: HttpErrorResponse) {
        console.error('Error in getCamList()', error.message);
        // Token expired
        if (error.status == 401 || error.status == 403)
            this.router.navigate(['/login']);
//        if (!this.isConnected) {
//            this.errorMessage = "Check Internet connection";
//        } else {
        this.errorMessage = error.message;
//        }
    }

    processCamList(cameras: CameraSettings[]) {
        // console.log('processCamList()');
        if (cameras) {
            this.cameras = cameras;
            this.tags = this.allCamerasSupport ? CameraSettings.getTags(cameras) : [];
            console.log('Total cameras: ' + cameras.length);
        } else {
            console.log('No cameras found.');
        }
        this.camerasLoaded();
    }

    camerasLoaded() {
        // SMB is remembered only while the server still has SMB access
        if (this.smbAccess)
            this.typeSelected = StorageUtils.getLastTypeSelected();
        if (this.cameraSelected == null && this.cameras.length > 0) {
            // Select last saved tag if cameras still have it
            const tag = StorageUtils.getLastTagSelected();
            if (tag != null && this.tags.some(t => t.name === tag)) {
                this.cameraSelected = tag;
                return;
            }
            // Select camera with last saved camId
            const camId = StorageUtils.getLastCameraSelected();
            for (let camera of this.cameras) {
                if (camera.id === camId) {
                    this.cameraSelected = camera;
                    return;
                }
            }
            // No camId found. Try to select first enabled camera.
            // for (let camera of this.cameras) {
            //     if (camera.enabled) {
            //         this.cameraSelected = camera;
            //         return;
            //     }
            // }
            // Select first camera.
            if (this.allCamerasSupport)
                this.cameraSelected = -1;
            else
                this.cameraSelected = this.cameras[0];
        }
    }

    getCameraName(cameraSettings: CameraSettings): string {
        return CameraSettings.getName(cameraSettings);
    }

}
