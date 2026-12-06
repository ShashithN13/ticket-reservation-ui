# TicketHub — Lab Sheet 09

A Spring Boot + MongoDB ticket reservation application with a responsive browser UI served from Spring Boot static resources.

## Requirements

- Java 17
- Maven 3.9+ (or compatible Maven installation)
- MongoDB running locally at `mongodb://localhost:27017`
- A modern browser

## Run the project

1. Extract the ZIP file.
2. Open the `ticket-reservation` project folder in IntelliJ IDEA or VS Code.
3. Make sure MongoDB is running.
4. Run the Spring Boot application:
   ```bash
   mvn spring-boot:run
   ```
   Alternatively, run `TicketReservationApplication.java` from the IDE.
5. Open `http://localhost:8080`.

The UI is served from `src/main/resources/static`. The frontend calls the backend through same-origin `/api/...` URLs, so no separate frontend server is required.

## Demo accounts

The `DataLoader` creates these accounts when the users collection is empty:

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Organizer | `organizer` | `organizer123` |
| Customer | `customer` | `customer123` |

Registration lets users choose CUSTOMER or ORGANIZER. ADMIN accounts cannot be self-registered; the seeded Organizer and Admin accounts are available for lab testing.
Usernames are trimmed and enforced as unique by a MongoDB unique index.

## UI features

- Register and sign in with JWT authentication.
- Customer: browse events, reserve up to the available seat count, change a confirmed reservation, and cancel it.
- Organizer: create and edit own events, view reservations for own events.
- Admin: view system statistics and all reservations, list/edit/delete users, create/edit/delete events.
- Admin account deletion is blocked for the currently signed-in admin.
- User deletion is blocked when that user has a confirmed reservation.
- Event deletion is blocked when the event has reservations.

## API endpoints used by the UI

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/events` | Authenticated |
| GET | `/api/events/{id}` | Authenticated |
| POST | `/api/events` | ADMIN / ORGANIZER |
| PUT | `/api/events/{id}` | ADMIN / ORGANIZER (owner or admin) |
| DELETE | `/api/events/{id}` | ADMIN |
| POST | `/api/reservations` | CUSTOMER |
| GET | `/api/reservations/my` | CUSTOMER |
| PUT | `/api/reservations/{id}` | CUSTOMER (own confirmed reservation; increase limited by available seats) |
| GET | `/api/reservations` | ADMIN / ORGANIZER |
| DELETE | `/api/reservations/{id}` | CUSTOMER (own) / ADMIN |
| GET | `/api/admin/stats` | ADMIN |
| GET | `/api/admin/users` | ADMIN |
| PUT | `/api/admin/users/{id}` | ADMIN |
| DELETE | `/api/admin/users/{id}` | ADMIN |

## Lab 09 network configuration

`application.properties` is configured with:

```properties
server.port=8080
server.address=0.0.0.0
server.forward-headers-strategy=framework
spring.data.mongodb.uri=${MONGODB_URI:mongodb://localhost:27017/ticket_reservation_db}
spring.data.mongodb.auto-index-creation=true
app.jwt.secret=${JWT_SECRET:TicketReservationLab09SecretKeyForHS384Sign!!!!!}
app.jwt.expiration-ms=3600000
```

For LAN testing, connect the phone and computer to the same Wi-Fi, find the computer's IPv4 address using `ipconfig`, then open `http://<COMPUTER_IPV4>:8080` on the phone. Allow Java/Spring Boot through the Windows firewall if prompted.

For ngrok testing, start the app first, then run an HTTP tunnel for port 8080, for example:

```bash
ngrok http 8080
```

Use the HTTPS forwarding URL printed by ngrok. Do not publish the demo JWT secret or demo account passwords as production credentials. Use a private `JWT_SECRET` environment variable for any deployment beyond the lab.

## Suggested lab test flow

1. Sign in as `organizer` and create an event with 20 seats.
2. Edit the event and change its ticket price.
3. Sign out and sign in as `customer`.
4. Reserve 2 seats and confirm that the reservation appears in My reservations.
5. Attempt to reserve more seats than are available; the API should reject overbooking.
6. Cancel the reservation and confirm that the available seat count increases.
7. Sign in as `admin` and inspect statistics and the users/reservations tables.
8. Edit a customer's full name.
9. Attempt to delete the signed-in admin; the API should reject it.
10. Attempt to delete a user with a confirmed reservation; the API should reject it.
11. Repeat the event and reservation checks through the LAN URL and ngrok URL if those tasks are part of the lab submission.

## Important implementation note

The current reservation service checks and updates the available seat count in a read-modify-save sequence. It is suitable for the basic lab demonstration but is not concurrency-safe under simultaneous booking requests. A production system should use an atomic MongoDB update or transaction for seat allocation.
