
package com.commutepool;

final class Domain {

    private Domain() {
    }

    enum VehicleType {
        CAR,
        MOTORCYCLE,
        SCOOTER
    }

    enum RideStatus {
        AVAILABLE,
        FULL,
        CANCELLED,
        COMPLETED
    }

    enum RequestStatus {
        PENDING,
        WAITING_LIST,
        AWAITING_CONFIRMATION,
        CONFIRMED,
        REJECTED,
        EXPIRED,
        CANCELLED
    }
}
