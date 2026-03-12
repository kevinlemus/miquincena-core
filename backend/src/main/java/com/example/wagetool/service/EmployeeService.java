package com.example.wagetool.service;

import com.example.wagetool.model.Employee;
import com.example.wagetool.repository.EmployeeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class EmployeeService {
    private final EmployeeRepository repository;

    @Autowired
    public EmployeeService(EmployeeRepository repository) {
        this.repository = repository;
    }

    public List<Employee> findAll() {
        return repository.findAll();
    }

    public Optional<Employee> findById(@NonNull Long id) {
        return repository.findById(id);
    }

    public Employee save(@NonNull Employee employee) {
        return repository.save(employee);
    }

    public void deleteById(@NonNull Long id) {
        repository.deleteById(id);
    }
}
