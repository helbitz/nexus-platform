var builder = WebApplication.CreateSlimBuilder(args);

// TODO: Register order-domain services, EF Core context & MassTransit consumers here...
builder.Services.AddEndpointsApiExplorer(); // Minimal API placeholder only for now.

var app = builder.Build();

app.MapGet("/", () => Results.Ok("Order Service Running")); 

app.Run();