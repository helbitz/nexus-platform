var builder = WebApplication.CreateSlimBuilder(args);

// Configure services for the main platform gateway
builder.Services.AddRouting(); // Placeholder until full middleware pipeline defined later...

var app = builder.Build();

app.MapGet("/", () => Results.Ok("Nexus Platform Gateway Online")); 

app.Run();