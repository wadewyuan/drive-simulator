import * as THREE from 'three';

export class World {
    constructor(scene) {
        this.scene = scene;
        this.createGround();
        this.createParkingSpots();
    }

    createGround() {
        const geometry = new THREE.PlaneGeometry(100, 100);
        const material = new THREE.MeshStandardMaterial({
            color: 0x555555,
            roughness: 0.8,
            metalness: 0.2
        });
        const ground = new THREE.Mesh(geometry, material);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        // Grid helper
        const gridHelper = new THREE.GridHelper(100, 100);
        this.scene.add(gridHelper);
    }

    createParkingSpots() {
        // Standard Chinese Parking Spot: ~2.5m x 5.3m
        // Let's draw lines.

        const spotWidth = 2.5;
        const spotLength = 5.3;
        const lineWidth = 0.15;

        // Create a parking spot group
        const spotGroup = new THREE.Group();

        // White lines material
        const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });

        // Left line
        const leftLine = new THREE.Mesh(new THREE.PlaneGeometry(lineWidth, spotLength), lineMaterial);
        leftLine.rotation.x = -Math.PI / 2;
        leftLine.position.set(-spotWidth / 2, 0.01, 0);
        spotGroup.add(leftLine);

        // Right line
        const rightLine = new THREE.Mesh(new THREE.PlaneGeometry(lineWidth, spotLength), lineMaterial);
        rightLine.rotation.x = -Math.PI / 2;
        rightLine.position.set(spotWidth / 2, 0.01, 0);
        spotGroup.add(rightLine);

        // Back line (optional, usually open or has a stopper)
        // Let's add a back line for visibility
        const backLine = new THREE.Mesh(new THREE.PlaneGeometry(spotWidth, lineWidth), lineMaterial);
        backLine.rotation.x = -Math.PI / 2;
        backLine.position.set(0, 0.01, spotLength / 2);
        spotGroup.add(backLine);

        // Position the spot
        spotGroup.position.set(0, 0, 0); // Center of the world
        this.scene.add(spotGroup);
    }
}
