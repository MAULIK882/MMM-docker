/* global Module */

Module.register("MMM-Dockerstat", {
  defaults: {
    host: "192.168.1.10", // Host of the Docker Engine
    user: "pi", // User to SSH into
    password: "", // Password for SSH (leave empty if using keys)
    sshKeyPath: "", // Path to private SSH key (optional)
    containers: [], // Array of container names to monitor. Empty = All
    interval: 60000, // Update every minute
    animationSpeed: 1000,
  },

  getStyles: function () {
    return ["MMM-Dockerstat.css", "font-awesome.css"];
  },

  start: function () {
    this.dockerData = [];
    this.loaded = false;
    this.error = null;

    // Convert legacy single-container config to new array format if needed
    if (this.config.container) {
      this.config.containers = [this.config.container];
    }

    this.sendSocketNotification("CONFIG", this.config);
  },

  getDom: function () {
    var wrapper = document.createElement("div");
    wrapper.className = "small";

    if (this.error) {
      wrapper.innerHTML = "Error: " + this.error;
      wrapper.className = "dimmed light small";
      return wrapper;
    }

    if (!this.loaded) {
      wrapper.innerHTML = "Loading Docker stats...";
      wrapper.className = "dimmed light small";
      return wrapper;
    }

    if (this.dockerData.length === 0) {
      wrapper.innerHTML = "No containers found.";
      wrapper.className = "dimmed light small";
      return wrapper;
    }

    var table = document.createElement("table");
    table.className = "small";

    for (var i = 0; i < this.dockerData.length; i++) {
      var container = this.dockerData[i];
      var row = document.createElement("tr");
      table.appendChild(row);

      var iconCell = document.createElement("td");
      iconCell.className = "status-icon";
      var icon = document.createElement("span");

      if (container.status.includes("Up")) {
        icon.className = "fa fa-check-circle";
        icon.style.color = "#98fb98"; // PaleGreen
      } else {
        icon.className = "fa fa-times-circle";
        icon.style.color = "#ff6b6b"; // Pastel Red
      }
      iconCell.appendChild(icon);
      row.appendChild(iconCell);

      var nameCell = document.createElement("td");
      nameCell.className = "container-name";
      nameCell.innerHTML = container.name;
      row.appendChild(nameCell);

      var statusCell = document.createElement("td");
      statusCell.className = "container-status dimmed";
      statusCell.innerHTML = container.status;
      row.appendChild(statusCell);
    }

    wrapper.appendChild(table);
    return wrapper;
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "DOCKER_DATA") {
      this.dockerData = payload;
      this.loaded = true;
      this.error = null;
      this.updateDom(this.config.animationSpeed);
    } else if (notification === "ERROR") {
      this.error = payload;
      this.loaded = true;
      this.updateDom(this.config.animationSpeed);
    }
  },
});
